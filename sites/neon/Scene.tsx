"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Scanline, ChromaticAberration, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { neonGame, neonState } from "./state";

// シーン全体で共有する値。コンポーネント同士はこれを介してやりとりする
type World = {
  speed: number;
  /** 地面が流れた距離。地面の模様・ヤシの木・ゲートはこれに合わせて動く */
  offset: number;
  carX: number;
  shake: number;
  /** クリックで起きた衝撃波。xy = 地面上の座標（offset 込み）、z = 発生時刻 */
  ripples: THREE.Vector4[];
  rippleIndex: number;
};

const CAR_Z = -3;
const GRID_Z = -40;
const RIPPLE_SPEED = 18;
const RIPPLE_LIFE = 3;

// ワールド座標 z を、地面シェーダーの座標（ローカル y + offset）に直す
const toGridY = (z: number, offset: number) => GRID_Z - z + offset;

// シェーダーと同じ式で、衝撃波による地面の高さを求める（車を跳ねさせる）
function rippleHeight(w: World, x: number, gy: number, time: number) {
  let h = 0;
  for (const r of w.ripples) {
    const age = time - r.z;
    if (age < 0 || age > RIPPLE_LIFE) continue;
    const d = Math.hypot(x - r.x, gy - r.y);
    const k = (d - age * RIPPLE_SPEED) * 0.6;
    h += Math.exp(-k * k) * (1 - age / RIPPLE_LIFE) * 2.5;
  }
  return h;
}

/* ---------------- 空 ---------------- */

const skyVert = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyFrag = /* glsl */ `
  uniform float uNight;
  varying vec3 vPos;
  void main() {
    float h = normalize(vPos).y;
    vec3 hor = mix(vec3(0.35, 0.03, 0.2), vec3(0.07, 0.0, 0.09), uNight);
    vec3 mid = mix(vec3(0.06, 0.0, 0.09), vec3(0.01, 0.0, 0.03), uNight);
    vec3 top = mix(vec3(0.012, 0.0, 0.03), vec3(0.0, 0.0, 0.006), uNight);
    vec3 col = mix(hor, mid, smoothstep(0.0, 0.1, h));
    col = mix(col, top, smoothstep(0.1, 0.55, h));
    col *= mix(0.15, 1.0, smoothstep(-0.04, 0.0, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const starVert = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uNight;
  uniform float uDpr;
  varying float vA;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    float tw = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed * 3.0) + aSeed * 60.0);
    gl_PointSize = (1.6 + aSeed * 3.2) * uDpr;
    vA = tw * uNight * smoothstep(0.03, 0.25, normalize(position).y);
  }
`;
const starFrag = /* glsl */ `
  varying float vA;
  void main() {
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(vec3(1.0, 0.85, 1.0) * 1.6, a * vA);
  }
`;

// 流れ星。uv.x が 0 の側が頭
const meteorFrag = /* glsl */ `
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float tail = pow(clamp(1.0 - vUv.x, 0.0, 1.0), 3.0);
    float core = 1.0 - abs(vUv.y - 0.5) * 2.0;
    gl_FragColor = vec4(vec3(1.0, 0.8, 1.0) * 2.5, tail * core * uAlpha);
  }
`;

function Sky() {
  const skyU = useMemo(() => ({ uNight: { value: 0 } }), []);
  // R3F は uniforms を複製して持つので、毎フレームの更新はマテリアル側に書き込む
  const skyMat = useRef<THREE.ShaderMaterial>(null!);
  const starMat = useRef<THREE.ShaderMaterial>(null!);
  const night = useRef(0);
  const starU = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 }, uDpr: { value: 1 } }), []);
  const stars = useMemo(() => {
    const n = 1400;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2;
      const y = Math.pow(Math.random(), 0.7);
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * r * 200, y * 200, Math.sin(th) * r * 200 - 40], i * 3);
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, []);

  const meteors = useRef<THREE.Mesh[]>([]);
  const meteorU = useMemo(() => [0, 1, 2].map(() => ({ uAlpha: { value: 0 } })), []);
  // 頭が原点に来るよう、平面を右へずらす
  const meteorGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), []);
  const meteorState = useMemo(() => [0, 1, 2].map((i) => ({ start: 2 + i * 3, dur: 0.9, from: new THREE.Vector3(), dir: new THREE.Vector3() })), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    // 下へ進むほど日が暮れる
    const target = 0.12 + 0.88 * THREE.MathUtils.smoothstep(scrollState.progress, 0.02, 0.45);
    night.current = THREE.MathUtils.damp(night.current, target, 2, dt);
    skyMat.current.uniforms.uNight.value = night.current;
    const su = starMat.current.uniforms;
    su.uNight.value = night.current;
    su.uTime.value = t;
    su.uDpr.value = state.gl.getPixelRatio();

    meteorState.forEach((m, i) => {
      const mesh = meteors.current[i];
      if (!mesh) return;
      let age = t - m.start;
      if (age > m.dur) {
        // 夜が深いほど流れ星が多い
        m.start = t + THREE.MathUtils.lerp(7, 1.2, night.current) * (0.5 + Math.random());
        m.dur = 0.6 + Math.random() * 0.6;
        m.from.set(THREE.MathUtils.randFloatSpread(220), 45 + Math.random() * 45, -150 - Math.random() * 40);
        const a = -0.35 - Math.random() * 0.4;
        m.dir.set(Math.cos(a) * (Math.random() < 0.5 ? -1 : 1), Math.sin(a), 0);
        age = -1;
      }
      const p = Math.max(age, 0) / m.dur;
      mesh.visible = age >= 0;
      mesh.position.copy(m.from).addScaledVector(m.dir, p * 70);
      mesh.rotation.z = Math.atan2(-m.dir.y, -m.dir.x);
      mesh.scale.set(14 + p * 12, 0.35, 1);
      (mesh.material as THREE.ShaderMaterial).uniforms.uAlpha.value = Math.sin(p * Math.PI) * night.current;
    });
  });

  return (
    <>
      <mesh renderOrder={-2}>
        <sphereGeometry args={[250, 32, 16]} />
        <shaderMaterial ref={skyMat} vertexShader={skyVert} fragmentShader={skyFrag} uniforms={skyU} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <points geometry={stars} renderOrder={-1}>
        <shaderMaterial ref={starMat} vertexShader={starVert} fragmentShader={starFrag} uniforms={starU} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      {meteorU.map((u, i) => (
        <mesh key={i} ref={(m) => void (meteors.current[i] = m!)} visible={false} renderOrder={-1}>

          <primitive object={meteorGeo} attach="geometry" />
          <shaderMaterial vertexShader={gridVertPlain} fragmentShader={meteorFrag} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </>
  );
}

/* ---------------- 地面（丘と衝撃波） ---------------- */

const gridVertPlain = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const gridVert = /* glsl */ `
  uniform float uOffset;
  uniform float uTime;
  uniform vec4 uRipples[4];
  varying vec2 vP;
  varying float vH;
  varying float vRing;
  varying float vLy;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }

  void main() {
    vec3 pos = position;
    vec2 p = vec2(pos.x, pos.y + uOffset);
    // 道路の外側だけ丘にする
    float side = smoothstep(16.0, 34.0, abs(pos.x));
    float h = side * (noise(p * 0.07) * 12.0 + noise(p * 0.21) * 3.0);

    float ring = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 r = uRipples[i];
      float age = uTime - r.z;
      if (age < 0.0 || age > ${RIPPLE_LIFE.toFixed(1)}) continue;
      float k = (length(p - r.xy) - age * ${RIPPLE_SPEED.toFixed(1)}) * 0.6;
      float w = exp(-k * k) * (1.0 - age / ${RIPPLE_LIFE.toFixed(1)});
      h += w * 2.5;
      ring += w;
    }
    pos.z += h;
    vP = p;
    vH = h;
    vRing = ring;
    vLy = pos.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;
const gridFrag = /* glsl */ `
  varying vec2 vP;
  varying float vH;
  varying float vRing;
  varying float vLy;
  void main() {
    vec2 g = abs(fract(vP * 0.5) - 0.5) / fwidth(vP * 0.5);
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    float ring = clamp(vRing, 0.0, 1.0);
    // 丘の頂は水色、衝撃波の波頭は白く光る
    vec3 lineCol = mix(vec3(1.0, 0.0, 0.67), vec3(0.0, 0.9, 1.0), clamp(vH / 12.0, 0.0, 1.0));
    lineCol = mix(lineCol, vec3(1.0), ring);
    vec3 base = vec3(0.05, 0.0, 0.1) + vec3(0.35, 0.0, 0.3) * ring;
    vec3 col = mix(base, lineCol * (2.0 + ring * 2.0), line);
    // 道路の両端に水色のライン
    float e = abs(abs(vP.x) - 6.0) / fwidth(vP.x);
    col = mix(col, vec3(0.0, 0.9, 1.0) * 2.5, 1.0 - min(e / 1.5, 1.0));
    gl_FragColor = vec4(col, smoothstep(50.0, 32.0, vLy));
  }
`;

function Grid({ world }: { world: World }) {
  const uniforms = useMemo(() => ({ uOffset: { value: 0 }, uTime: { value: 0 }, uRipples: { value: world.ripples } }), [world]);
  const mat = useRef<THREE.ShaderMaterial>(null!);
  useFrame((state, dt) => {
    // ミニゲーム中は、時間がたつほど道が速くなる
    const game = neonGame.playing ? 24 + neonGame.elapsed * 0.7 : 0;
    const target = 8 + Math.min(Math.abs(scrollState.velocity) * 1.5, 80) + neonState.warp * 140 + game;
    world.speed = THREE.MathUtils.damp(world.speed, target, 3, dt);
    world.offset += world.speed * dt;
    // R3F は uniforms を複製して持つので、マテリアル側に書き込む
    const u = mat.current.uniforms;
    u.uOffset.value = world.offset;
    u.uTime.value = state.clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, GRID_Z]}>
      <planeGeometry args={[200, 100, 160, 120]} />
      <shaderMaterial ref={mat} vertexShader={gridVert} fragmentShader={gridFrag} uniforms={uniforms} transparent />
    </mesh>
  );
}

// 画面のクリックで、その地点から衝撃波を広げる
function ShockwaveInput({ world }: { world: World }) {
  const { camera, clock } = useThree();
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a, button, input, label")) return;
      const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      // 空をクリックしたら、地平線の手前に落とす
      if (!ray.ray.intersectPlane(ground, hit) || hit.z < -85) hit.set(ray.ray.direction.x * 60, 0, -70);
      const r = world.ripples[world.rippleIndex++ % world.ripples.length];
      r.set(hit.x, toGridY(hit.z, world.offset), clock.elapsedTime, 0);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [camera, clock, world]);
  return null;
}

/* ---------------- 太陽と山 ---------------- */

const sunFrag = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - 0.5;
    if (length(c) > 0.5) discard;
    vec3 col = mix(vec3(1.0, 0.1, 0.55), vec3(1.0, 0.8, 0.1), vUv.y);
    // 下半分に、上へ流れる横縞の切れ目を入れる
    float stripe = step(0.5, fract(vUv.y * 14.0 - uTime * 0.4));
    float cut = vUv.y < 0.5 ? mix(1.0, stripe, smoothstep(0.5, 0.1, vUv.y)) : 1.0;
    if (cut < 0.5) discard;
    gl_FragColor = vec4(col * 1.6, 1.0);
  }
`;

function Sun() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((state, dt) => {
    (ref.current.material as THREE.ShaderMaterial).uniforms.uTime.value = state.clock.elapsedTime;
    // スクロールするほど太陽が沈む
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, 9 - scrollState.progress * 12, 2, dt);
  });
  return (
    <mesh ref={ref} position={[0, 9, -80]}>
      <planeGeometry args={[36, 36]} />
      <shaderMaterial vertexShader={gridVertPlain} fragmentShader={sunFrag} uniforms={uniforms} toneMapped={false} />
    </mesh>
  );
}

function Mountains() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(160, 30, 80, 12);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const side = Math.min(Math.abs(x) / 30, 1);
      const h = (Math.sin(x * 0.35) * 0.5 + 0.5) * (Math.cos(x * 0.13 + 1) * 0.5 + 0.5) * 16 * side * (y + 15) / 30;
      pos.setZ(i, h);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <mesh geometry={geo} rotation-x={-Math.PI / 2} position={[0, 0, -75]}>
      <meshBasicMaterial color="#00e5ff" wireframe transparent opacity={0.5} />
    </mesh>
  );
}

/* ---------------- 道路わきのヤシの木とゲート ---------------- */

const ROAD_BACK = -110;
const ROAD_FRONT = 14;
const ROAD_LEN = ROAD_FRONT - ROAD_BACK;

function Palms({ world }: { world: World }) {
  const count = 20;
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const trunk = new THREE.CylinderGeometry(0.1, 0.22, 7, 6, 8);
    // 幹を少ししならせる
    const tp = trunk.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const y = tp.getY(i) + 3.5;
      tp.setX(i, tp.getX(i) + (y / 7) ** 2 * 0.8);
      tp.setY(i, y);
    }
    parts.push(trunk);
    for (let k = 0; k < 8; k++) {
      const leaf = new THREE.PlaneGeometry(3.4, 0.55, 8, 1);
      const lp = leaf.attributes.position;
      for (let i = 0; i < lp.count; i++) {
        const x = lp.getX(i) + 1.7;
        const taper = 1 - x / 3.6;
        lp.setXYZ(i, x, -((x / 3.4) ** 2) * 1.6, lp.getY(i) * taper);
      }
      leaf.rotateY((k / 8) * Math.PI * 2 + 0.3);
      leaf.translate(0.8, 7, 0);
      parts.push(leaf.toNonIndexed());
    }
    return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  }, []);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        side: i % 2 ? 1 : -1,
        x: 9 + Math.random() * 5,
        z0: (i / count) * ROAD_LEN + Math.random() * 3,
        s: 0.8 + Math.random() * 0.5,
        rot: Math.random() * Math.PI * 2,
      })),
    []
  );
  const m = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    items.forEach((it, i) => {
      const z = ROAD_BACK + ((it.z0 + world.offset) % ROAD_LEN);
      // 奥で生まれるときは地面から伸びてくる
      const grow = THREE.MathUtils.smoothstep(z, ROAD_BACK, ROAD_BACK + 20);
      m.position.set(it.side * it.x, 0, z);
      m.rotation.set(0, it.rot, 0);
      m.scale.set(it.s, it.s * grow, it.s);
      m.updateMatrix();
      ref.current.setMatrixAt(i, m.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial color="#07000f" side={THREE.DoubleSide} fog={false} />
    </instancedMesh>
  );
}

// 道路をまたぐネオンのゲート。チェックポイントのように次々くぐる
function Gates({ world }: { world: World }) {
  const refs = useRef<THREE.Group[]>([]);
  const n = 3;
  useFrame(() => {
    refs.current.forEach((g, i) => {
      const z = ROAD_BACK + ((i * (ROAD_LEN / n) + world.offset * 1) % ROAD_LEN);
      g.position.z = z;
      const s = THREE.MathUtils.smoothstep(z, ROAD_BACK, ROAD_BACK + 25);
      g.scale.set(1, s, 1);
    });
  });
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#00e5ff").multiplyScalar(2.2), toneMapped: false, fog: false }), []);
  const mat2 = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff00aa").multiplyScalar(2.2), toneMapped: false, fog: false }), []);
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g!)}>
          <mesh position={[-6.5, 3.5, 0]} material={mat}>
            <boxGeometry args={[0.12, 7, 0.12]} />
          </mesh>
          <mesh position={[6.5, 3.5, 0]} material={mat}>
            <boxGeometry args={[0.12, 7, 0.12]} />
          </mesh>
          <mesh position={[0, 7, 0]} material={mat2}>
            <boxGeometry args={[13.12, 0.12, 0.12]} />
          </mesh>
          <mesh position={[0, 6.6, 0]} material={mat2}>
            <boxGeometry args={[13.12, 0.05, 0.05]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------------- 車 ---------------- */

const trailFrag = /* glsl */ `
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    // pow に負の値を渡すと NaN になり、Bloom で画面全体が黒くなるので clamp する
    float core = max(1.0 - abs(vUv.x - 0.5) * 2.0, 0.0);
    gl_FragColor = vec4(uColor, pow(clamp(vUv.y, 0.0, 1.0), 1.5) * core);
  }
`;

function Car({ world }: { world: World }) {
  const ref = useRef<THREE.Group>(null!);
  const vel = useRef(0);
  const TRAIL = 40;
  const hist = useMemo(() => new Float32Array(TRAIL), []);
  const trails = useMemo(
    () =>
      [-0.62, 0.62].map((dx) => ({
        dx,
        geo: new THREE.PlaneGeometry(1, 1, 1, TRAIL - 1),
        u: { uColor: { value: new THREE.Color("#ff2a6d").multiplyScalar(3) } },
      })),
    []
  );
  const edges = useMemo(
    () => ({
      body: new THREE.EdgesGeometry(new THREE.BoxGeometry(1.8, 0.34, 3.6)),
      cabin: new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.55, 0.8, 0.36, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, 1.4)),
    }),
    []
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    // マウスで車線を変える
    const prev = world.carX;
    world.carX = THREE.MathUtils.damp(world.carX, state.pointer.x * 4.2, 2.5, dt);
    vel.current = THREE.MathUtils.damp(vel.current, (world.carX - prev) / Math.max(dt, 1e-3), 8, dt);

    const gyRear = toGridY(CAR_Z + 1.8, world.offset);
    const gyFront = toGridY(CAR_Z - 1.8, world.offset);
    const hr = rippleHeight(world, world.carX, gyRear, t);
    const hf = rippleHeight(world, world.carX, gyFront, t);
    const g = ref.current;
    g.position.set(world.carX, (hr + hf) / 2 + Math.sin(t * 20) * 0.015, CAR_Z);
    g.rotation.set(Math.atan2(hf - hr, 3.6), -vel.current * 0.06, -vel.current * 0.05);

    // テールランプの光跡。過去の車の x を、流れる地面に沿って後ろへ並べる
    hist.copyWithin(1, 0);
    hist[0] = world.carX;
    const step = 0.02 + world.speed * 0.006;
    for (const tr of trails) {
      const p = tr.geo.attributes.position;
      for (let i = 0; i < TRAIL; i++) {
        const z = CAR_Z + 1.82 + i * step;
        const x = hist[i] + tr.dx;
        const y = 0.45 + g.position.y;
        // 行 i は PlaneGeometry の上から i 番目。uv.y は先頭ほど 1
        p.setXYZ(i * 2, x - 0.07, y, z);
        p.setXYZ(i * 2 + 1, x + 0.07, y, z);
      }
      p.needsUpdate = true;
    }
  });

  const neon = (c: string, k = 2.5) => new THREE.Color(c).multiplyScalar(k);
  return (
    <>
      <group ref={ref}>
        <mesh position={[0, 0.34, 0]}>
          <boxGeometry args={[1.8, 0.34, 3.6]} />
          <meshBasicMaterial color="#0a0018" />
        </mesh>
        <lineSegments geometry={edges.body} position={[0, 0.34, 0]}>
          <lineBasicMaterial color={neon("#00e5ff")} toneMapped={false} />
        </lineSegments>
        <mesh position={[0, 0.69, 0.3]} scale={[1.1, 1, 1.4]} rotation-y={Math.PI / 4}>
          <cylinderGeometry args={[0.55, 0.8, 0.36, 4, 1]} />
          <meshBasicMaterial color="#12002a" />
        </mesh>
        <lineSegments geometry={edges.cabin} position={[0, 0.69, 0.3]}>
          <lineBasicMaterial color={neon("#ff00aa")} toneMapped={false} />
        </lineSegments>
        {[
          [-0.92, -1.1],
          [0.92, -1.1],
          [-0.92, 1.15],
          [0.92, 1.15],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.22, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.24, 0.24, 0.22, 12]} />
            <meshBasicMaterial color="#05000a" />
          </mesh>
        ))}
        {/* テールランプ */}
        <mesh position={[0, 0.45, 1.81]}>
          <boxGeometry args={[1.5, 0.08, 0.02]} />
          <meshBasicMaterial color={neon("#ff2a6d", 4)} toneMapped={false} />
        </mesh>
        {/* 車体の下の光 */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}>
          <planeGeometry args={[3.4, 5]} />
          <shaderMaterial
            vertexShader={gridVertPlain}
            fragmentShader={/* glsl */ `
              varying vec2 vUv;
              void main() {
                float d = length((vUv - 0.5) * vec2(1.0, 0.75));
                gl_FragColor = vec4(1.0, 0.0, 0.7, smoothstep(0.5, 0.0, d) * 0.9);
              }
            `}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
      {trails.map((tr, i) => (
        <mesh key={i} geometry={tr.geo} frustumCulled={false}>
          <shaderMaterial vertexShader={gridVertPlain} fragmentShader={trailFrag} uniforms={tr.u} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/* ---------------- ミニゲーム：コインとブロック ---------------- */

const LANES = [-4, -2, 0, 2, 4];
const PICKS = 16;
type Pick = { x: number; z: number; kind: "coin" | "block"; alive: boolean; spin: number };

// 道の奥から流れてくるコイン（取ると +100）とブロック（ぶつかると残機が減る）。衝撃波が当たったブロックは壊れて +50
function Pickups({ world }: { world: World }) {
  const coins = useRef<THREE.InstancedMesh>(null!);
  const blocks = useRef<THREE.InstancedMesh>(null!);
  const frames = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const picks = useMemo<Pick[]>(() => Array.from({ length: PICKS }, () => ({ x: 0, z: 999, kind: "coin", alive: false, spin: 0 })), []);
  const next = useRef(0);
  const hide = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const g = neonGame;
    if (g.playing) {
      g.elapsed += dt;
      next.current -= dt;
      // 一定の間隔で奥に置く。進むほど間隔が詰まり、ブロックの割合が増える
      if (next.current <= 0) {
        next.current = Math.max(0.28, 0.75 - g.elapsed * 0.012);
        const free = picks.find((p) => !p.alive);
        if (free) {
          free.alive = true;
          free.z = -95;
          free.x = LANES[Math.floor(Math.random() * LANES.length)];
          free.kind = Math.random() < Math.min(0.6, 0.3 + g.elapsed * 0.008) ? "block" : "coin";
          free.spin = Math.random() * Math.PI;
        }
      }
    }

    let ci = 0;
    let bi = 0;
    for (const p of picks) {
      if (!p.alive) continue;
      p.z += world.speed * dt;
      if (p.z > 10 || !g.playing) {
        p.alive = false;
        continue;
      }
      // 車との当たり判定
      if (Math.abs(p.z - CAR_Z) < 1.8 && Math.abs(p.x - world.carX) < 1.3) {
        p.alive = false;
        if (p.kind === "coin") {
          g.score += 100;
          g.coins++;
        } else {
          g.lives--;
          g.hits++;
          world.shake = 2;
        }
        continue;
      }
      // 衝撃波の輪がブロックを通ったら壊す
      if (p.kind === "block") {
        const gy = toGridY(p.z, world.offset);
        for (const r of world.ripples) {
          const age = t - r.z;
          if (age < 0 || age > RIPPLE_LIFE) continue;
          if (Math.abs(Math.hypot(p.x - r.x, gy - r.y) - age * RIPPLE_SPEED) < 1.6) {
            p.alive = false;
            g.score += 50;
            g.smashed++;
            break;
          }
        }
        if (!p.alive) continue;
      }
      p.spin += dt * 3;
      if (p.kind === "coin") {
        dummy.position.set(p.x, 1 + Math.sin(t * 4 + p.spin) * 0.2, p.z);
        dummy.rotation.set(0, p.spin, 0);
        dummy.scale.setScalar(0.55);
        dummy.updateMatrix();
        coins.current.setMatrixAt(ci++, dummy.matrix);
      } else {
        dummy.position.set(p.x, 0.8, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.6, 1.6, 1.6);
        dummy.updateMatrix();
        blocks.current.setMatrixAt(bi, dummy.matrix);
        frames.current.setMatrixAt(bi++, dummy.matrix);
      }
    }
    for (let i = ci; i < PICKS; i++) coins.current.setMatrixAt(i, hide);
    for (let i = bi; i < PICKS; i++) {
      blocks.current.setMatrixAt(i, hide);
      frames.current.setMatrixAt(i, hide);
    }
    coins.current.instanceMatrix.needsUpdate = true;
    blocks.current.instanceMatrix.needsUpdate = true;
    frames.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={coins} args={[undefined, undefined, PICKS]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={new THREE.Color("#ffb800").multiplyScalar(2.5)} toneMapped={false} fog={false} />
      </instancedMesh>
      <instancedMesh ref={blocks} args={[undefined, undefined, PICKS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#1a0010" fog={false} />
      </instancedMesh>
      <instancedMesh ref={frames} args={[undefined, undefined, PICKS]} frustumCulled={false}>
        <boxGeometry args={[1.04, 1.04, 1.04]} />
        <meshBasicMaterial color={new THREE.Color("#ff2a2a").multiplyScalar(3)} wireframe toneMapped={false} fog={false} />
      </instancedMesh>
    </>
  );
}

/* ---------------- インベーダー ---------------- */

// 2コマずつのドット絵（12×8）。上の段から順に使う
const SPRITES: [string[], string[]][] = [
  [
    ["....XX......", "...XXXX.....", "..XXXXXX....", ".XX.XX.XX...", ".XXXXXXXX...", "...X..X.....", "..X.XX.X....", ".X.X..X.X..."],
    ["....XX......", "...XXXX.....", "..XXXXXX....", ".XX.XX.XX...", ".XXXXXXXX...", "..X.XX.X....", ".X......X...", "..X....X...."],
  ],
  [
    ["..X.....X...", "...X...X....", "..XXXXXXX...", ".XX.XXX.XX..", "XXXXXXXXXXX.", "X.XXXXXXX.X.", "X.X.....X.X.", "...XX.XX...."],
    ["..X.....X...", "X..X...X..X.", "X.XXXXXXX.X.", "XXX.XXX.XXX.", "XXXXXXXXXXX.", ".XXXXXXXXX..", "..X.....X...", ".X.......X.."],
  ],
  [
    ["....XXXX....", ".XXXXXXXXXX.", "XXXXXXXXXXXX", "XXX..XX..XXX", "XXXXXXXXXXXX", "...XX..XX...", "..XX.XX.XX..", "XX........XX"],
    ["....XXXX....", ".XXXXXXXXXX.", "XXXXXXXXXXXX", "XXX..XX..XXX", "XXXXXXXXXXXX", "..XXX..XXX..", ".XX..XX..XX.", "..XX....XX.."],
  ],
];
const SPRITE_COLORS = ["#ff00aa", "#00e5ff", "#ffb800"];
const COLS = 8;
const ROWS = 3;
const PX = 0.4;
const SLOTS = 12 * 8;

type Invader = { row: number; col: number; killAt: number; deadAt: number; pos: THREE.Vector3; vel: Float32Array };

function Invaders({ world }: { world: World }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const lasers = useRef<THREE.Mesh[]>([]);
  const laserLife = useRef<number[]>([0, 0, 0, 0, 0, 0]);
  const count = COLS * ROWS * SLOTS;

  const invaders = useMemo<Invader[]>(() => {
    const list: Invader[] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) list.push({ row: r, col: c, killAt: 0, deadAt: -1, pos: new THREE.Vector3(), vel: new Float32Array(SLOTS * 3) });
    // 撃ち落とす順番はばらばらに。ピン留めの終わりまでに全滅する
    const order = list.map((_, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((idx, k) => (list[idx].killAt = 0.06 + (k / (list.length - 1)) * 0.86));
    return list;
  }, []);
  const colors = useMemo(() => SPRITE_COLORS.map((c) => new THREE.Color(c).multiplyScalar(2.2)), []);
  const white = useMemo(() => new THREE.Color(4, 4, 4), []);
  const march = useRef({ steps: 0 });
  const m = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    invaders.forEach((inv, i) => {
      for (let s = 0; s < SLOTS; s++) ref.current.setColorAt(i * SLOTS + s, colors[inv.row]);
    });
    ref.current.instanceColor!.needsUpdate = true;
  }, [invaders, colors]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const mesh = ref.current;
    const invade = neonState.invade;
    const alive = invaders.filter((v) => neonState.battle < v.killAt).length;
    mesh.visible = invade > 0.001;

    // 本家と同じく、数が減るほど行進が速くなる
    march.current.steps += dt * (1.6 + (1 - alive / invaders.length) * 7);
    const step = Math.floor(march.current.steps);
    const frame = step % 2;
    const tri = step % 16;
    const xoff = (tri < 8 ? tri : 16 - tri) * 0.9 - 3.6;
    const drop = (1 - THREE.MathUtils.smoothstep(invade, 0, 1)) * 40;

    let colorDirty = false;
    invaders.forEach((inv, i) => {
      const cx = (inv.col - (COLS - 1) / 2) * 7.2 + xoff;
      const cy = 36.5 - inv.row * 4.6 + drop + Math.sin(t * 1.5 + inv.col) * 0.15;
      const cz = -55;
      const shouldLive = neonState.battle < inv.killAt;

      if (!shouldLive && inv.deadAt < 0) {
        // 撃墜。ドットをばらまき、車からレーザーを飛ばす
        inv.deadAt = t;
        inv.pos.set(cx, cy, cz);
        for (let s = 0; s < SLOTS; s++) {
          inv.vel[s * 3] = THREE.MathUtils.randFloatSpread(14);
          inv.vel[s * 3 + 1] = Math.random() * 10 + 2;
          inv.vel[s * 3 + 2] = THREE.MathUtils.randFloatSpread(14);
        }
        fireLaser(new THREE.Vector3(cx, cy, cz));
        world.shake = Math.min(world.shake + 0.35, 0.8);
        world.ripples[world.rippleIndex++ % world.ripples.length].set(world.carX, toGridY(CAR_Z - 4, world.offset), t, 0);
      } else if (shouldLive && inv.deadAt >= 0) {
        inv.deadAt = -1;
        for (let s = 0; s < SLOTS; s++) mesh.setColorAt(i * SLOTS + s, colors[inv.row]);
        colorDirty = true;
      }

      const sprite = SPRITES[inv.row][frame];
      const age = inv.deadAt < 0 ? 0 : t - inv.deadAt;
      for (let s = 0; s < SLOTS; s++) {
        const px = s % 12;
        const py = Math.floor(s / 12);
        const on = inv.deadAt < 0 ? sprite[py][px] === "X" : SPRITES[inv.row][0][py][px] === "X";
        const lx = (px - 5.5) * PX;
        const ly = (3.5 - py) * PX;
        if (inv.deadAt < 0) {
          m.position.set(cx + lx, cy + ly, cz);
          m.scale.setScalar(on ? PX * 0.92 : 0);
          m.rotation.set(0, 0, 0);
        } else {
          // 爆発したドットは重力で落ちながら小さくなる
          const k = Math.max(0, 1 - age / 1.6);
          m.position.set(inv.pos.x + lx + inv.vel[s * 3] * age, inv.pos.y + ly + inv.vel[s * 3 + 1] * age - 9 * age * age, inv.pos.z + inv.vel[s * 3 + 2] * age);
          m.rotation.set(age * inv.vel[s * 3] * 0.5, age * inv.vel[s * 3 + 2] * 0.5, 0);
          m.scale.setScalar(on ? PX * 0.92 * k : 0);
          if (age < 0.25) {
            mesh.setColorAt(i * SLOTS + s, age < 0.12 ? white : colors[inv.row]);
            colorDirty = true;
          }
        }
        m.updateMatrix();
        mesh.setMatrixAt(i * SLOTS + s, m.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty) mesh.instanceColor!.needsUpdate = true;

    lasers.current.forEach((l, i) => {
      laserLife.current[i] = Math.max(0, laserLife.current[i] - dt);
      l.visible = laserLife.current[i] > 0;
      (l.material as THREE.MeshBasicMaterial).opacity = laserLife.current[i] / 0.22;
    });
  });

  const laserIndex = useRef(0);
  const tmp = useMemo(() => ({ from: new THREE.Vector3() }), []);
  function fireLaser(to: THREE.Vector3) {
    const i = laserIndex.current++ % lasers.current.length;
    const l = lasers.current[i];
    if (!l) return;
    tmp.from.set(world.carX, 0.8, CAR_Z - 1.8);
    l.position.copy(tmp.from).lerp(to, 0.5);
    l.scale.set(1, 1, tmp.from.distanceTo(to));
    l.lookAt(to);
    laserLife.current[i] = 0.22;
  }

  return (
    <>
      <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} fog={false} />
      </instancedMesh>
      {laserLife.current.map((_, i) => (
        <mesh key={i} ref={(l) => void (lasers.current[i] = l!)} visible={false}>
          <boxGeometry args={[0.1, 0.1, 1]} />
          <meshBasicMaterial color={new THREE.Color(i % 2 ? "#00e5ff" : "#ff00aa").multiplyScalar(4)} toneMapped={false} transparent fog={false} />
        </mesh>
      ))}
    </>
  );
}

/* ---------------- ハイパースペース ---------------- */

function Warp({ world }: { world: World }) {
  const n = 500;
  const ref = useRef<THREE.LineSegments>(null!);
  const data = useMemo(() => {
    const base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 40;
      base.set([Math.cos(a) * r, 3 + Math.sin(a) * r * 0.6, -Math.random() * 200], i * 3);
    }
    const pos = new Float32Array(n * 6);
    const col = new Float32Array(n * 6);
    const palette = ["#00e5ff", "#ff00aa", "#ffffff", "#ffb800"].map((c) => new THREE.Color(c).multiplyScalar(2));
    for (let i = 0; i < n; i++) {
      const c = palette[i % palette.length];
      col.set([c.r, c.g, c.b, 0, 0, 0], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { base, g };
  }, []);

  useFrame(() => {
    const w = neonState.warp;
    ref.current.visible = w > 0.01;
    if (!ref.current.visible) return;
    const len = 1 + w * w * 30;
    const p = data.g.attributes.position.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const [x, y, z0] = [data.base[i * 3], data.base[i * 3 + 1], data.base[i * 3 + 2]];
      const z = ((z0 + world.offset * 1.5) % 200) - 190;
      p.set([x, y, z, x, y, z - len], i * 6);
    }
    data.g.attributes.position.needsUpdate = true;
    (ref.current.material as THREE.LineBasicMaterial).opacity = w;
  });

  return (
    <lineSegments ref={ref} geometry={data.g} frustumCulled={false}>
      <lineBasicMaterial vertexColors transparent toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
    </lineSegments>
  );
}

/* ---------------- カメラ ---------------- */

function Rig({ world }: { world: World }) {
  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    world.shake = THREE.MathUtils.damp(world.shake, 0, 6, dt);
    const sx = (Math.random() - 0.5) * world.shake;
    const sy = (Math.random() - 0.5) * world.shake;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 2, 2, dt) + sx * 0.3;
    cam.position.y = THREE.MathUtils.damp(cam.position.y, 2 + state.pointer.y * 0.5, 2, dt) + sy * 0.3;
    // 編隊が来ると少し見上げる
    cam.lookAt(0, 3 + neonState.invade * (1 - neonState.battle) * 3, -60);
    const fov = 60 + neonState.warp * 30;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = THREE.MathUtils.damp(cam.fov, fov, 4, dt);
      cam.updateProjectionMatrix();
    }
  });
  return null;
}

export default function Scene() {
  const world = useMemo<World>(
    () => ({ speed: 8, offset: 0, carX: 0, shake: 0, ripples: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)), rippleIndex: 0 }),
    []
  );
  return (
    <FixedCanvas camera={{ position: [0, 2, 8], fov: 60, far: 300 }}>
      <color attach="background" args={["#120024"]} />
      <fog attach="fog" args={["#120024", 40, 140]} />
      <Sky />
      <Sun />
      <Mountains />
      <Grid world={world} />
      <Palms world={world} />
      <Gates world={world} />
      <Car world={world} />
      <Pickups world={world} />
      <Invaders world={world} />
      <Warp world={world} />
      <ShockwaveInput world={world} />
      <Rig world={world} />
      <EffectComposer>
        <Bloom mipmapBlur intensity={1.2} luminanceThreshold={0.3} />
        <ChromaticAberration offset={[0.0025, 0.0015]} radialModulation modulationOffset={0.15} />
        <Scanline blendFunction={BlendFunction.OVERLAY} density={1.2} opacity={0.18} />
        <Noise opacity={0.08} />
        <Vignette darkness={0.9} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
