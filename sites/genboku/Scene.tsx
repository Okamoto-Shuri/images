"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { dropInk, inkState, TINTS, type Drop } from "./state";

// 2D の流体シミュレーション（半ラグランジュ移流 + 圧力投影 + 渦度強調）。
// 墨の濃さを dye の r（墨）と g（朱）に持ち、濃いところほど重く沈むようにして、水に落ちた墨のにじみを作る。

const SIM_RES = 128;
const DYE_RES = 720;
const PRESSURE_ITER = 20;
const CURL = 20;
const GRAVITY = 45;
const VELOCITY_DISSIPATION = 0.25;
const DYE_DISSIPATION = 0.045;
const SCROLL_FOLLOW = 0.25;

const vert = /* glsl */ `
  uniform vec2 texelSize;
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
  void main() {
    vUv = uv;
    vL = uv - vec2(texelSize.x, 0.0);
    vR = uv + vec2(texelSize.x, 0.0);
    vT = uv + vec2(0.0, texelSize.y);
    vB = uv - vec2(0.0, texelSize.y);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const head = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vL;
  varying vec2 vR;
  varying vec2 vT;
  varying vec2 vB;
`;

const splatFrag = /* glsl */ `${head}
  uniform sampler2D uTarget;
  uniform float aspect;
  uniform vec3 color;
  uniform vec2 point;
  uniform float radius;
  void main() {
    vec2 p = vUv - point;
    p.x *= aspect;
    vec3 splat = exp(-dot(p, p) / radius) * color;
    gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + splat, 1.0);
  }
`;

// uShift はページのスクロールに墨を追従させるためのずれ。画面外から来る分は水（0）として扱う
const advectFrag = /* glsl */ `${head}
  uniform sampler2D uVelocity;
  uniform sampler2D uSource;
  uniform vec2 texelSize;
  uniform float dt;
  uniform float dissipation;
  uniform float uShift;
  void main() {
    vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize - vec2(0.0, uShift);
    if (coord.y < 0.0 || coord.y > 1.0) { gl_FragColor = vec4(0.0); return; }
    gl_FragColor = texture2D(uSource, coord) / (1.0 + dissipation * dt);
  }
`;

const curlFrag = /* glsl */ `${head}
  uniform sampler2D uVelocity;
  void main() {
    float L = texture2D(uVelocity, vL).y;
    float R = texture2D(uVelocity, vR).y;
    float T = texture2D(uVelocity, vT).x;
    float B = texture2D(uVelocity, vB).x;
    gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
  }
`;

// 渦度強調に加えて、墨の濃いところに下向きの力をかける
const forceFrag = /* glsl */ `${head}
  uniform sampler2D uVelocity;
  uniform sampler2D uCurl;
  uniform sampler2D uDye;
  uniform float curl;
  uniform float gravity;
  uniform float dt;
  void main() {
    float L = texture2D(uCurl, vL).x;
    float R = texture2D(uCurl, vR).x;
    float T = texture2D(uCurl, vT).x;
    float B = texture2D(uCurl, vB).x;
    float C = texture2D(uCurl, vUv).x;
    vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
    force /= length(force) + 0.0001;
    force *= curl * C;
    force.y *= -1.0;
    vec4 dye = texture2D(uDye, vUv);
    vec2 vel = texture2D(uVelocity, vUv).xy;
    vel += force * dt;
    vel.y -= gravity * min(dye.r + dye.g, 1.2) * dt;
    vel = clamp(vel, -1000.0, 1000.0);
    gl_FragColor = vec4(vel, 0.0, 1.0);
  }
`;

const divergenceFrag = /* glsl */ `${head}
  uniform sampler2D uVelocity;
  void main() {
    float L = texture2D(uVelocity, vL).x;
    float R = texture2D(uVelocity, vR).x;
    float T = texture2D(uVelocity, vT).y;
    float B = texture2D(uVelocity, vB).y;
    vec2 C = texture2D(uVelocity, vUv).xy;
    if (vL.x < 0.0) L = -C.x;
    if (vR.x > 1.0) R = -C.x;
    if (vT.y > 1.0) T = -C.y;
    if (vB.y < 0.0) B = -C.y;
    gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
  }
`;

const fadeFrag = /* glsl */ `${head}
  uniform sampler2D uTexture;
  uniform float value;
  void main() {
    gl_FragColor = value * texture2D(uTexture, vUv);
  }
`;

const pressureFrag = /* glsl */ `${head}
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  void main() {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    float div = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
  }
`;

const gradientFrag = /* glsl */ `${head}
  uniform sampler2D uPressure;
  uniform sampler2D uVelocity;
  void main() {
    float L = texture2D(uPressure, vL).x;
    float R = texture2D(uPressure, vR).x;
    float T = texture2D(uPressure, vT).x;
    float B = texture2D(uPressure, vB).x;
    vec2 vel = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
    gl_FragColor = vec4(vel, 0.0, 1.0);
  }
`;

// 和紙の上に墨を重ねて表示する。紙の繊維で濃さが少し揺らぎ、にじみの縁がわずかに濃くなる
const displayFrag = /* glsl */ `${head}
  uniform sampler2D uDye;
  uniform vec2 texelSize;
  uniform float aspect;
  uniform vec3 uDeep;
  uniform vec3 uLight;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
    return v;
  }
  void main() {
    vec2 p = vec2(vUv.x * aspect, vUv.y);
    float cloud = fbm(p * 5.0);
    float grain = noise(p * 420.0);
    vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * p;
    float fibers = smoothstep(0.6, 0.85, fbm(q * vec2(9.0, 70.0)));
    vec3 paper = vec3(0.949, 0.929, 0.890) - 0.05 * cloud + 0.012 * fibers - 0.025 * grain;

    vec4 dye = texture2D(uDye, vUv);
    float soak = 0.8 + 0.4 * cloud;
    float a = 1.0 - exp(-dye.r * soak * 2.4);
    vec2 e = texelSize * 1.5;
    vec2 g = vec2(
      texture2D(uDye, vUv + vec2(e.x, 0.0)).r - texture2D(uDye, vUv - vec2(e.x, 0.0)).r,
      texture2D(uDye, vUv + vec2(0.0, e.y)).r - texture2D(uDye, vUv - vec2(0.0, e.y)).r
    );
    a = clamp(a + min(length(g) * 2.0, 0.25) * (1.0 - a), 0.0, 0.97);
    vec3 ink = mix(uLight, uDeep, smoothstep(0.1, 0.85, a));
    vec3 col = mix(paper, ink, a);

    float shu = 1.0 - exp(-dye.g * soak * 2.4);
    col *= mix(vec3(1.0), vec3(0.78, 0.2, 0.14), clamp(shu, 0.0, 0.92));

    float v = length(vUv - 0.5);
    col *= 1.0 - 0.22 * v * v;
    gl_FragColor = vec4(col, 1.0);
  }
`;

type Target = THREE.WebGLRenderTarget;

function target(w: number, h: number) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
  });
}

function pingPong(w: number, h: number) {
  let a = target(w, h);
  let b = target(w, h);
  return {
    texel: new THREE.Vector2(1 / w, 1 / h),
    get read() {
      return a;
    },
    get write() {
      return b;
    },
    swap() {
      [a, b] = [b, a];
    },
    dispose() {
      a.dispose();
      b.dispose();
    },
  };
}

function resolution(base: number, aspect: number): [number, number] {
  return aspect > 1 ? [Math.round(base * aspect), base] : [base, Math.round(base / aspect)];
}

function hexToVec3(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const TINT_VECS = TINTS.map((t) => ({ deep: hexToVec3(t.deep), light: hexToVec3(t.light) }));

function createFluid(gl: THREE.WebGLRenderer, aspect: number) {
  const velocity = pingPong(...resolution(SIM_RES, aspect));
  const pressure = pingPong(...resolution(SIM_RES, aspect));
  const dye = pingPong(...resolution(DYE_RES, aspect));
  const [sw, sh] = resolution(SIM_RES, aspect);
  const curlRT = target(sw, sh);
  const divRT = target(sw, sh);
  const simTexel = velocity.texel;

  const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader,
      uniforms: { texelSize: { value: simTexel }, ...uniforms },
      depthTest: false,
      depthWrite: false,
    });

  const m = {
    splat: mat(splatFrag, {
      uTarget: { value: null },
      aspect: { value: aspect },
      color: { value: new THREE.Vector3() },
      point: { value: new THREE.Vector2() },
      radius: { value: 0 },
    }),
    advect: mat(advectFrag, {
      uVelocity: { value: null },
      uSource: { value: null },
      dt: { value: 0 },
      dissipation: { value: 0 },
      uShift: { value: 0 },
    }),
    curl: mat(curlFrag, { uVelocity: { value: null } }),
    force: mat(forceFrag, {
      uVelocity: { value: null },
      uCurl: { value: null },
      uDye: { value: null },
      curl: { value: CURL },
      gravity: { value: GRAVITY },
      dt: { value: 0 },
    }),
    divergence: mat(divergenceFrag, { uVelocity: { value: null } }),
    fade: mat(fadeFrag, { uTexture: { value: null }, value: { value: 0.8 } }),
    pressure: mat(pressureFrag, { uPressure: { value: null }, uDivergence: { value: null } }),
    gradient: mat(gradientFrag, { uPressure: { value: null }, uVelocity: { value: null } }),
  };

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);

  const pass = (material: THREE.ShaderMaterial, out: Target) => {
    quad.material = material;
    gl.setRenderTarget(out);
    gl.render(scene, camera);
  };

  // 画面比率に合わせて円く見えるよう、横長なら半径を広げる
  const splat = (x: number, y: number, vx: number, vy: number, color: [number, number, number], radius: number) => {
    const u = m.splat.uniforms;
    u.point.value.set(x, y);
    u.radius.value = aspect > 1 ? radius * aspect : radius;
    u.uTarget.value = velocity.read.texture;
    u.color.value.set(vx, vy, 0);
    pass(m.splat, velocity.write);
    velocity.swap();
    u.uTarget.value = dye.read.texture;
    u.color.value.set(...color);
    pass(m.splat, dye.write);
    dye.swap();
  };

  return {
    dye,
    splat,
    // 水面に落ちた一滴。大きな塊が沈みながら、周りに細い筋がほどけていく
    drop(d: Drop) {
      const amt = d.amount ?? 1;
      const size = d.size ?? 1;
      const ink = (k: number): [number, number, number] => (d.shu ? [0, amt * k, 0] : [amt * k, 0, 0]);
      splat(d.x, d.y, (Math.random() - 0.5) * 40, -200 * size, ink(1.2), 0.0012 * size);
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.012 * size * (0.5 + Math.random());
        splat(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, Math.cos(a) * 120, Math.sin(a) * 120 - 60, ink(0.2 + Math.random() * 0.3), 0.00035 * size);
      }
    },
    step(dt: number, shift: number) {

      m.curl.uniforms.uVelocity.value = velocity.read.texture;
      pass(m.curl, curlRT);

      const f = m.force.uniforms;
      f.uVelocity.value = velocity.read.texture;
      f.uCurl.value = curlRT.texture;
      f.uDye.value = dye.read.texture;
      f.dt.value = dt;
      pass(m.force, velocity.write);
      velocity.swap();

      m.divergence.uniforms.uVelocity.value = velocity.read.texture;
      pass(m.divergence, divRT);

      m.fade.uniforms.uTexture.value = pressure.read.texture;
      pass(m.fade, pressure.write);
      pressure.swap();

      m.pressure.uniforms.uDivergence.value = divRT.texture;
      for (let i = 0; i < PRESSURE_ITER; i++) {
        m.pressure.uniforms.uPressure.value = pressure.read.texture;
        pass(m.pressure, pressure.write);
        pressure.swap();
      }

      m.gradient.uniforms.uPressure.value = pressure.read.texture;
      m.gradient.uniforms.uVelocity.value = velocity.read.texture;
      pass(m.gradient, velocity.write);
      velocity.swap();

      const a = m.advect.uniforms;
      a.dt.value = dt;
      a.uShift.value = shift;
      a.uVelocity.value = velocity.read.texture;
      a.uSource.value = velocity.read.texture;
      a.dissipation.value = VELOCITY_DISSIPATION;
      pass(m.advect, velocity.write);
      velocity.swap();

      a.uVelocity.value = velocity.read.texture;
      a.uSource.value = dye.read.texture;
      a.dissipation.value = DYE_DISSIPATION;
      pass(m.advect, dye.write);
      dye.swap();

      gl.setRenderTarget(null);
    },
    dispose() {
      [velocity, pressure, dye].forEach((p) => p.dispose());
      curlRT.dispose();
      divRT.dispose();
      Object.values(m).forEach((x) => x.dispose());
      quad.geometry.dispose();
    },
  };
}

function Ink() {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const aspect = size.width / size.height;
  // 比率が大きく変わったとき（端末の回転など）だけ作り直す
  const bucket = Math.round(aspect * 4) / 4;
  const fluid = useMemo(() => createFluid(gl, bucket), [gl, bucket]);
  const display = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: displayFrag,
        uniforms: {
          uDye: { value: null },
          texelSize: { value: fluid.dye.texel },
          aspect: { value: bucket },
          uDeep: { value: hexToVec3(TINTS[0].deep) },
          uLight: { value: hexToVec3(TINTS[0].light) },
        },
        depthTest: false,
        depthWrite: false,
      }),
    [fluid, bucket]
  );
  const last = useMemo(() => ({ x: -1, y: -1, scroll: -1 }), []);

  useEffect(() => () => fluid.dispose(), [fluid]);
  useEffect(() => () => display.dispose(), [display]);

  // クリックした場所に墨を落とす（リンクやボタンの操作では落とさない）
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      dropInk({ x: e.clientX / window.innerWidth, y: 1 - e.clientY / window.innerHeight, amount: 0.8, size: 0.8 });
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 30);

    while (inkState.drops.length) fluid.drop(inkState.drops.shift()!);

    // カーソルの動きで水をかき混ぜ、うっすらと墨を引く
    const x = (state.pointer.x + 1) / 2;
    const y = (state.pointer.y + 1) / 2;
    if (last.x >= 0) {
      const dx = x - last.x;
      const dy = y - last.y;
      const speed = Math.hypot(dx * bucket, dy);
      if (speed > 0.0005) {
        const ink = Math.min(speed * 3, 0.12);
        fluid.splat(x, y, dx * 5000, dy * 5000, [ink, 0, 0], 0.0009);
      }
    }
    last.x = x;
    last.y = y;

    if (last.scroll < 0) last.scroll = scrollState.scroll;
    // 大きく飛んだとき（アンカー移動など）に墨がまとめて画面外へ流れないよう、1フレームのずれを抑える
    const shift = THREE.MathUtils.clamp(((scrollState.scroll - last.scroll) / window.innerHeight) * SCROLL_FOLLOW, -0.01, 0.01);
    last.scroll = scrollState.scroll;

    fluid.step(dt, shift);

    const t = TINT_VECS[inkState.tint];
    const k = 1 - Math.exp(-dt * 3);
    const u = display.uniforms;
    u.uDye.value = fluid.dye.read.texture;
    u.uDeep.value.lerp(t.deep, k);
    u.uLight.value.lerp(t.light, k);
  }, -1);

  return (
    <mesh frustumCulled={false} material={display}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 1] }}>
      <Ink />
    </FixedCanvas>
  );
}
