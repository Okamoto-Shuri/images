"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { EffectComposer, ChromaticAberration, Noise } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { auraState } from "./state";

// セクションごとのオブジェの位置と大きさ。最初の節は「触れる」実験台なので中央に大きく置く
const KEYS = [
  { x: 0, y: 0.05, s: 1.0 },
  { x: -1.7, y: 0.1, s: 1.0 },
  { x: 1.8, y: -0.2, s: 0.9 },
  { x: -1.6, y: 0, s: 1.05 },
  { x: 1.7, y: 0.2, s: 0.95 },
  { x: -1.5, y: -0.1, s: 1.1 },
  { x: 0, y: 0, s: 1.4 },
];

// Ashima の 3D シンプレックスノイズ
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

// 球の表面を法線方向に押し出す量。うるおうほど大きくゆったり揺れ、乾くほど細かいしわが立つ
const DISP = /* glsl */ `
uniform float uTime;
uniform float uMoist;
uniform float uPokeAmt;
uniform float uRipT;
uniform float uJiggle;
uniform vec3 uPoke;
uniform vec3 uRip;
${NOISE}
float disp(vec3 p) {
  float m = uMoist;
  float big = snoise(p * 1.4 + vec3(uTime * 0.25)) * (0.06 + 0.11 * m);
  float fine = (snoise(p * 7.0) * 0.55 + snoise(p * 16.0 + 3.0) * 0.45) * 0.04 * (1.0 - m);
  float poke = -uPokeAmt * exp(-(1.0 - dot(p, uPoke)) * 10.0);
  float d = acos(clamp(dot(p, uRip), -1.0, 1.0));
  float rip = sin(d * 14.0 - uRipT * 9.0) * exp(-uRipT * 1.1) * exp(-d * 0.7) * 0.07 * step(d, uRipT * 2.4);
  float jig = sin(p.y * 5.0 + uTime * 16.0) * uJiggle * 0.06;
  return big + fine + poke + rip + jig;
}
`;

const dryColor = new THREE.Color("#c9aa9a");
const tmpTone = new THREE.Color();
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();

function Blob() {
  const mesh = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null!);
  const poke = useRef({ target: 0, v: 0 });
  const jiggle = useRef(0);
  const lastDrop = useRef(0);
  const shown = useRef({ moist: auraState.moisture, color: new THREE.Color("#c9aa9a") });

  // onBeforeCompile で差し込むユニフォーム。値はこのオブジェクトを直接書き換える
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMoist: { value: auraState.moisture },
      uPokeAmt: { value: 0 },
      uRipT: { value: 10 },
      uJiggle: { value: 0 },
      uPoke: { value: new THREE.Vector3(0, 0, 1) },
      uRip: { value: new THREE.Vector3(0, 1, 0) },
    }),
    []
  );

  const onBeforeCompile = useMemo(
    () => (shader: THREE.WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${DISP}`)
        .replace(
          "#include <beginnormal_vertex>",
          /* glsl */ `
          vec3 sp = normalize(position);
          vec3 tA = normalize(cross(sp, abs(sp.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
          vec3 tB = cross(sp, tA);
          vec3 pA = normalize(sp + tA * 0.012);
          vec3 pB = normalize(sp + tB * 0.012);
          vec3 d0 = sp * (1.0 + disp(sp));
          vec3 dA = pA * (1.0 + disp(pA));
          vec3 dB = pB * (1.0 + disp(pB));
          vec3 objectNormal = normalize(cross(dA - d0, dB - d0));
          `
        )
        .replace("#include <begin_vertex>", "vec3 transformed = d0;");
    },
    [uniforms]
  );

  useFrame((state, dt) => {
    const f = scrollState.progress * (KEYS.length - 1);
    const i = Math.min(Math.floor(f), KEYS.length - 2);
    const t = THREE.MathUtils.smootherstep(f - i, 0, 1);
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const k = 1 - Math.pow(0.03, dt);
    const m = mesh.current;

    m.position.x = THREE.MathUtils.lerp(m.position.x, THREE.MathUtils.lerp(a.x, b.x, t) + state.pointer.x * 0.12, k);
    m.position.y = THREE.MathUtils.lerp(m.position.y, THREE.MathUtils.lerp(a.y, b.y, t) + state.pointer.y * 0.12, k);
    m.scale.setScalar(THREE.MathUtils.lerp(m.scale.x, THREE.MathUtils.lerp(a.s, b.s, t), k));
    m.rotation.y += dt * 0.15;
    m.rotation.z = scrollState.progress * Math.PI;

    // 触れたところがへこみ、離すとばねのように戻る
    const p = poke.current;
    const cur = uniforms.uPokeAmt.value;
    p.v += ((p.target - cur) * 90 - p.v * 9) * dt;
    uniforms.uPokeAmt.value = cur + p.v * dt;
    jiggle.current = THREE.MathUtils.damp(jiggle.current, 0, 2.2, dt);
    uniforms.uJiggle.value = jiggle.current;

    // 製品が落とされたら、落ちた向きから波紋を広げる（オブジェの回転を打ち消してローカルの向きにする）
    if (auraState.drops !== lastDrop.current) {
      lastDrop.current = auraState.drops;
      tmpV.set(auraState.dropDir.x, auraState.dropDir.y, 0.8).normalize();
      tmpV.applyQuaternion(tmpQ.copy(m.quaternion).invert());
      uniforms.uRip.value.copy(tmpV);
      uniforms.uRipT.value = 0;
      jiggle.current = 0.6;
    }
    uniforms.uRipT.value += dt;
    uniforms.uTime.value += dt * (1 + Math.min(Math.abs(scrollState.velocity) * 0.02, 1.5));

    const sh = shown.current;
    sh.moist = THREE.MathUtils.damp(sh.moist, auraState.moisture, 2.5, dt);
    uniforms.uMoist.value = sh.moist;
    // 乾いた肌のくすんだ色から、最後に使った製品の色へ、水分量のぶんだけ寄せる
    sh.color.lerp(tmpTone.set(auraState.tone).lerp(dryColor, 1 - sh.moist), 1 - Math.pow(0.1, dt));
    const mt = mat.current;
    mt.color.copy(sh.color);
    mt.roughness = THREE.MathUtils.lerp(0.72, 0.04, sh.moist);
    mt.clearcoat = THREE.MathUtils.lerp(0.02, 1, sh.moist);
    mt.iridescence = THREE.MathUtils.lerp(0.02, 1, sh.moist);
    mt.sheen = THREE.MathUtils.lerp(1, 0.05, sh.moist);

    // 画面上の位置と半径を Site に渡す（ドロップの当たり判定用）
    const { width, height } = state.size;
    tmpV.copy(m.position).project(state.camera);
    auraState.screen.x = (tmpV.x * 0.5 + 0.5) * width;
    auraState.screen.y = (-tmpV.y * 0.5 + 0.5) * height;
    const cam = state.camera as THREE.PerspectiveCamera;
    const dist = cam.position.distanceTo(m.position);
    auraState.screen.r = (m.scale.x / (Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist)) * (height / 2);
  });

  return (
    <mesh
      ref={mesh}
      onPointerMove={(e) => {
        e.stopPropagation();
        uniforms.uPoke.value.copy(mesh.current.worldToLocal(e.point.clone()).normalize());
        poke.current.target = 0.16;
        document.body.style.cursor = "grab";
      }}
      onPointerOut={() => {
        poke.current.target = 0;
        document.body.style.cursor = "";
      }}
      onPointerDown={() => (jiggle.current = 1)}
    >
      <sphereGeometry args={[1, 200, 200]} />
      <meshPhysicalMaterial
        ref={mat}
        onBeforeCompile={onBeforeCompile}
        color="#c9aa9a"
        roughness={0.7}
        metalness={0.05}
        clearcoat={0.02}
        clearcoatRoughness={0.1}
        iridescence={0.02}
        iridescenceIOR={1.3}
        sheen={1}
        sheenColor="#ffffff"
        sheenRoughness={0.6}
      />
    </mesh>
  );
}

function Bubbles() {
  const items = [
    [-3, 1.8, -1, 0.18],
    [3.2, -1.6, -0.5, 0.26],
    [-2.4, -2, 0.5, 0.12],
    [2.6, 2.1, -2, 0.2],
    [0.5, -2.4, -1.5, 0.15],
  ];
  return (
    <>
      {items.map(([x, y, z, r], i) => (
        <Float key={i} speed={2} floatIntensity={2}>
          <mesh position={[x, y, z]}>
            <sphereGeometry args={[r, 32, 32]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0} transmission={1} thickness={0.5} iridescence={1} />
          </mesh>
        </Float>
      ))}
    </>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 5.5], fov: 45 }}>
      <color attach="background" args={["#f6ede6"]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[2, 3, 4]} intensity={1.5} />
      <Environment resolution={256}>
        <color attach="background" args={["#e9dcd6"]} />
        <Lightformer form="rect" intensity={3} position={[0, 3, 3]} scale={[6, 2, 1]} />
        <Lightformer form="ring" color="#ffc4dd" intensity={4} position={[-4, 0, 2]} scale={3} />
        <Lightformer form="ring" color="#bcd9ff" intensity={4} position={[4, -1, 2]} scale={3} />
      </Environment>
      <Blob />
      <Bubbles />
      <EffectComposer>
        <ChromaticAberration offset={[0.0012, 0.0012]} radialModulation modulationOffset={0.3} />
        <Noise opacity={0.035} />
      </EffectComposer>
    </FixedCanvas>
  );
}
