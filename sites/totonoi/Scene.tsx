"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { totonoiState } from "./state";

// 各コンポーネントが同じ補間済みの phase を読むための共有値
const phaseNow = { v: 0 };

const BG_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// 背景。サウナの板壁と熱気 → 水の中の揺らぎ → 夕暮れの空 を phase で混ぜる
const BG_FRAG = /* glsl */ `
uniform float uTime, uPhase;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; } return v; }
void main() {
  vec2 uv = vUv;
  // サウナ：縦の板と、下からゆらぐ熱
  float slat = smoothstep(0.0, 0.02, abs(fract(uv.x * 14.0) - 0.5) - 0.46);
  float heat = fbm(vec2(uv.x * 3.0, uv.y * 2.0 - uTime * 0.25));
  vec3 sauna = mix(vec3(0.16, 0.07, 0.03), vec3(0.42, 0.18, 0.07), heat * (1.2 - uv.y));
  sauna *= 0.85 + 0.15 * slat;
  sauna += vec3(1.0, 0.4, 0.12) * pow(1.0 - uv.y, 3.0) * 0.35;
  // 水風呂：青い水の中の光の揺らぎ
  float w = fbm(uv * 5.0 + vec2(uTime * 0.08, uTime * 0.05));
  vec3 water = mix(vec3(0.02, 0.1, 0.18), vec3(0.1, 0.42, 0.62), smoothstep(0.2, 1.0, uv.y) * 0.7 + w * 0.35);
  // 外気浴：夕暮れから夜へのグラデーションと、薄い雲
  vec3 sky = mix(vec3(0.95, 0.62, 0.42), vec3(0.16, 0.2, 0.38), smoothstep(0.0, 0.9, uv.y));
  sky = mix(sky, vec3(1.0, 0.9, 0.85), fbm(vec2(uv.x * 2.0 + uTime * 0.02, uv.y * 6.0)) * 0.18 * (1.0 - uv.y));
  float a = clamp(uPhase, 0.0, 1.0);
  float b = clamp(uPhase - 1.0, 0.0, 1.0);
  vec3 col = mix(mix(sauna, water, smoothstep(0.0, 1.0, a)), sky, smoothstep(0.0, 1.0, b));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function Backdrop() {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: BG_VERT, fragmentShader: BG_FRAG, depthWrite: false, uniforms: { uTime: { value: 0 }, uPhase: { value: 0 } } }), []);
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uPhase.value = phaseNow.v;
  });
  return (
    <mesh material={mat} position-z={-6} renderOrder={-1}>
      <planeGeometry args={[40, 22]} />
    </mesh>
  );
}

function Rig() {
  useFrame((state, dt) => {
    phaseNow.v = THREE.MathUtils.damp(phaseNow.v, totonoiState.phase, 2.2, dt);
    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, state.pointer.x * 0.3, 2, dt);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, state.pointer.y * 0.2, 2, dt);
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

/** サウナストーブの石。熱いほど、すき間が赤く光る */
function Stones() {
  const group = useRef<THREE.Group>(null!);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2522", roughness: 0.9, flatShading: true, emissive: "#ff5a1a", emissiveIntensity: 0.6 }), []);
  const stones = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const a = i * 2.39;
        const r = Math.sqrt(i / 26) * 1.3;
        return { p: [Math.cos(a) * r, 0.3 - r * 0.35 + (i % 3) * 0.05, Math.sin(a) * r * 0.6] as [number, number, number], s: 0.22 + ((i * 7) % 5) * 0.03, rot: [i, i * 2.1, i * 0.7] as [number, number, number] };
      }),
    []
  );
  useFrame((state, dt) => {
    const hot = 1 - THREE.MathUtils.clamp(phaseNow.v, 0, 1);
    mat.emissiveIntensity = hot * (0.5 + Math.sin(state.clock.elapsedTime * 2) * 0.1);
    group.current.position.y = THREE.MathUtils.damp(group.current.position.y, hot > 0.02 ? -2 : -4.5, 3, dt);
    group.current.visible = group.current.position.y > -4.3;
  });
  return (
    <group ref={group} position={[2.4, -1.7, 0]} scale={0.7}>
      {stones.map((s, i) => (
        <mesh key={i} material={mat} position={s.p} rotation={s.rot} scale={s.s}>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

const STEAM_VERT = /* glsl */ `
uniform float uTime, uDpr, uBurst;
attribute vec3 aSeed;
varying float vAlpha;
void main() {
  float speed = 0.08 + aSeed.z * 0.08 + uBurst * 0.25;
  float life = fract(uTime * speed + aSeed.x);
  vec3 p = position;
  p.y += life * 4.5;
  p.x += sin(uTime * 0.5 + aSeed.y * 6.28 + life * 4.0) * 0.6 * life - life * 0.8;
  vAlpha = sin(life * 3.14159) * (0.25 + uBurst * 0.5);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (220.0 + life * 700.0) * uDpr / -mv.z;
}`;
const STEAM_FRAG = /* glsl */ `
uniform float uOpacity;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vec3(1.0, 0.93, 0.86), a * a * vAlpha * uOpacity * 0.45);
  #include <colorspace_fragment>
}`;

/** 石から立つ湯気。ロウリュをすると、一気に濃く速くなる */
function Steam() {
  const N = 200;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(N * 3);
    const s = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      p.set([2.4 + (Math.random() - 0.5) * 2.2, -1.6, (Math.random() - 0.5) * 1.2], i * 3);
      s.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(s, 3));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STEAM_VERT,
        fragmentShader: STEAM_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uBurst: { value: 0 }, uOpacity: { value: 1 } },
      }),
    []
  );
  const seen = useRef(totonoiState.loyly);
  const burst = useRef(0);
  const time = useRef(0);
  useFrame((state, dt) => {
    if (totonoiState.loyly !== seen.current) {
      seen.current = totonoiState.loyly;
      burst.current = 1;
    }
    burst.current = Math.max(0, burst.current - dt * 0.35);
    // ロウリュ中は時間を速く進めて、蒸気が勢いよく立ちのぼるように見せる
    time.current += dt * (1 + burst.current * 2);
    mat.uniforms.uTime.value = time.current;
    mat.uniforms.uBurst.value = burst.current;
    mat.uniforms.uDpr.value = state.gl.getPixelRatio();
    mat.uniforms.uOpacity.value = 1 - THREE.MathUtils.clamp(phaseNow.v, 0, 1);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

const RIPPLES = 10;
const RIPPLE_VERT = /* glsl */ `
varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// 水面。記録した点から広がる輪を重ねる
const RIPPLE_FRAG = /* glsl */ `
uniform vec3 uDrops[${RIPPLES}];
uniform float uTime, uOpacity;
varying vec3 vWorld;
void main() {
  float h = 0.0;
  for (int i = 0; i < ${RIPPLES}; i++) {
    vec3 d = uDrops[i];
    float age = uTime - d.z;
    if (age < 0.0 || age > 4.0) continue;
    float r = length(vWorld.xz - d.xy);
    float front = age * 1.4;
    h += sin((r - front) * 16.0) * exp(-pow(r - front, 2.0) * 6.0) * exp(-age * 0.8);
  }
  vec3 base = vec3(0.35, 0.72, 0.95);
  vec3 col = base * (0.5 + h * 0.6) + vec3(1.0) * pow(max(h, 0.0), 3.0) * 0.8;
  float edge = 1.0 - smoothstep(4.0, 9.0, length(vWorld.xz));
  gl_FragColor = vec4(col, (0.25 + abs(h) * 0.5) * uOpacity * edge);
  #include <colorspace_fragment>
}`;

/** 水風呂の水面。マウスを動かした場所と、ときどき落ちるしずくから波紋が広がる */
function Ripples() {
  const drops = useMemo(() => Array.from({ length: RIPPLES }, () => new THREE.Vector3(0, 0, -99)), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RIPPLE_VERT,
        fragmentShader: RIPPLE_FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: { uDrops: { value: drops }, uTime: { value: 0 }, uOpacity: { value: 0 } },
      }),
    [drops]
  );
  const next = useRef(0);
  const last = useRef({ t: 0, x: 0, y: 0 });
  const hit = useMemo(() => new THREE.Vector3(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.6), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const add = (x: number, z: number, t: number) => {
    drops[next.current].set(x, z, t);
    next.current = (next.current + 1) % RIPPLES;
  };

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const water = 1 - Math.abs(phaseNow.v - 1);
    mat.uniforms.uTime.value = t;
    mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(water * 1.4, 0, 1);
    if (water < 0.2) return;
    // マウスが動いたら、その下の水面に波紋を置く
    const p = state.pointer;
    if (t - last.current.t > 0.25 && Math.hypot(p.x - last.current.x, p.y - last.current.y) > 0.04) {
      ray.setFromCamera(p, state.camera);
      if (ray.ray.intersectPlane(plane, hit)) add(hit.x, hit.z, t);
      last.current = { t, x: p.x, y: p.y };
    }
    if (Math.random() < 0.012) add((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4, t);
  });

  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position-y={-1.6}>
      <planeGeometry args={[24, 16]} />
    </mesh>
  );
}

const LEAVES = 60;
const dummy = new THREE.Object3D();

/** 外気浴で流れていく葉 */
function Leaves() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const items = useMemo(
    () =>
      Array.from({ length: LEAVES }, () => ({
        p: new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 4),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        s: 0.4 + Math.random() * 0.8,
      })),
    []
  );
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.12);
    s.quadraticCurveTo(0.09, 0, 0, 0.12);
    s.quadraticCurveTo(-0.09, 0, 0, -0.12);
    return new THREE.ShapeGeometry(s);
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b8e0a8", side: THREE.DoubleSide, transparent: true, opacity: 0 }), []);
  useFrame((state, dt) => {
    const vis = THREE.MathUtils.clamp(phaseNow.v - 1, 0, 1);
    mat.opacity = vis;
    mesh.current.visible = vis > 0.01;
    if (!mesh.current.visible) return;
    const t = state.clock.elapsedTime;
    items.forEach((it, i) => {
      it.p.x += (0.5 + it.s * 0.4) * dt;
      it.p.y += Math.sin(t + i) * 0.2 * dt - 0.05 * dt;
      if (it.p.x > 8) it.p.x = -8;
      it.r.x += dt * it.s;
      it.r.y += dt * 0.7;
      dummy.position.copy(it.p);
      dummy.rotation.copy(it.r);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, LEAVES]} frustumCulled={false} />;
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 6], fov: 45 }}>
      <color attach="background" args={["#1a0f0a"]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[2, 4, 5]} intensity={1.2} color="#ffe3cc" />
      <Rig />
      <Backdrop />
      <Stones />
      <Steam />
      <Ripples />
      <Leaves />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.55} />
        <Vignette darkness={0.7} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
