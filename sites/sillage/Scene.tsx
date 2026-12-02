"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer, MeshTransmissionMaterial } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { NOTES, sillageState } from "./state";

const BG = "#120e14";
const COUNT = 18000;
// 香りが立ちのぼる、瓶の口の位置（グループのローカル座標）
const EMIT = new THREE.Vector3(0, 1.05, 0);

const VERT = /* glsl */ `
uniform float uTime, uDpr, uSpeed;
uniform vec3 uW;
uniform vec3 uEmit;
uniform vec3 uTopA, uTopB, uMidA, uMidB, uLastA, uLastB;
attribute vec4 aSeed;
varying vec3 vColor;
varying float vAlpha;

// トップ：勢いよく上へ噴き上がり、細かくきらめく
vec3 topShape(float l, vec4 s) {
  float a = s.y * 6.2831;
  float r = l * (0.4 + s.z * 2.2);
  vec3 p = vec3(cos(a) * r, l * (4.5 + s.w * 2.5), sin(a) * r);
  p.x += sin(uTime * 3.0 + s.x * 40.0) * 0.04;
  return p;
}
// ミドル：瓶のまわりを渦を巻きながらめぐる
vec3 midShape(float l, vec4 s) {
  float a = s.y * 6.2831 + l * (7.0 + s.z * 4.0) + uTime * 0.35;
  float r = 0.5 + l * (1.2 + s.w * 1.4);
  return vec3(cos(a) * r, 0.2 + l * 0.9 + sin(a * 3.0 + s.x * 6.0) * 0.25, sin(a) * r);
}
// ラスト：低いところへ広がり、ゆっくり層になって漂う
vec3 lastShape(float l, vec4 s) {
  float a = s.y * 6.2831;
  float r = l * (1.5 + s.z * 4.5);
  float y = -0.6 - s.w * 1.2 + sin(uTime * 0.3 + s.x * 6.2831 + r) * 0.18 + l * 0.4;
  return vec3(cos(a) * r * 1.4, y, sin(a) * r * 0.7);
}

void main() {
  float speed = mix(mix(0.32, 0.14, clamp(uW.y, 0.0, 1.0)), 0.06, clamp(uW.z, 0.0, 1.0)) * uSpeed;
  float l = fract(uTime * speed * (0.6 + aSeed.w * 0.8) + aSeed.x);
  vec3 p = uEmit + topShape(l, aSeed) * uW.x + midShape(l, aSeed) * uW.y + lastShape(l, aSeed) * uW.z;
  vec3 cTop = mix(uTopA, uTopB, aSeed.z);
  vec3 cMid = mix(uMidA, uMidB, aSeed.z);
  vec3 cLast = mix(uLastA, uLastB, aSeed.z);
  vColor = cTop * uW.x + cMid * uW.y + cLast * uW.z;
  vAlpha = smoothstep(0.0, 0.08, l) * (1.0 - smoothstep(0.6, 1.0, l));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = (2.0 + aSeed.y * 3.0) * mix(1.0, 1.8, uW.z);
  gl_PointSize = size * uDpr * (6.0 / -mv.z);
}`;

const FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d) * vAlpha;
  gl_FragColor = vec4(vColor, a * 0.6);
  #include <colorspace_fragment>
}`;

const col = (c: string) => new THREE.Color(c);

function Aroma() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT * 4; i++) seed[i] = Math.random();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uDpr: { value: 1 },
          uSpeed: { value: 1 },
          uW: { value: new THREE.Vector3(1, 0, 0) },
          uEmit: { value: EMIT },
          uTopA: { value: col(NOTES[0].colors[0]) },
          uTopB: { value: col(NOTES[0].colors[1]) },
          uMidA: { value: col(NOTES[1].colors[0]) },
          uMidB: { value: col(NOTES[1].colors[1]) },
          uLastA: { value: col(NOTES[2].colors[0]) },
          uLastB: { value: col(NOTES[2].colors[1]) },
        },
      }),
    []
  );
  const note = useRef(0);
  useFrame((state, dt) => {
    note.current = THREE.MathUtils.damp(note.current, sillageState.note, 1.5, dt);
    const n = note.current;
    // 隣り合う段階どうしを、なめらかに混ぜる重み
    const w = mat.uniforms.uW.value as THREE.Vector3;
    w.set(Math.max(0, 1 - n), Math.max(0, 1 - Math.abs(n - 1)), Math.max(0, n - 1));
    // 調香台で香りをつくっているあいだは、粒子の色をその香りへ寄せる
    const keys = [["uTopA", "uTopB"], ["uMidA", "uMidB"], ["uLastA", "uLastB"]];
    const k = 1 - Math.pow(0.05, dt);
    keys.forEach((pair, i) =>
      pair.forEach((u, j) => {
        tmp.set(NOTES[i].colors[j]).lerp(tmp2.set(sillageState.custom[i][j]), sillageState.mix);
        (mat.uniforms[u].value as THREE.Color).lerp(tmp, k);
      })
    );
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uDpr.value = state.gl.getPixelRatio();
    mat.uniforms.uSpeed.value = THREE.MathUtils.damp(mat.uniforms.uSpeed.value, 1 + Math.min(Math.abs(scrollState.velocity) * 0.02, 1.5), 3, dt);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

const tmp = new THREE.Color();
const tmp2 = new THREE.Color();

const GLASS = new RoundedBoxGeometry(0.95, 1.15, 0.62, 4, 0.08);
const JUICE = new RoundedBoxGeometry(0.78, 0.72, 0.46, 4, 0.05);

function Bottle() {
  return (
    <group>
      <mesh position-y={0.2}>
        <primitive object={GLASS} attach="geometry" />
        <MeshTransmissionMaterial samples={4} resolution={256} thickness={0.6} roughness={0.05} ior={1.45} chromaticAberration={0.4} backside color="#f3e6ff" />
      </mesh>
      {/* 中の香水 */}
      <mesh position-y={0.05}>
        <primitive object={JUICE} attach="geometry" />
        <meshPhysicalMaterial color="#d9a77a" transparent opacity={0.45} roughness={0.2} />
      </mesh>
      <mesh position-y={0.86}>
        <cylinderGeometry args={[0.11, 0.13, 0.18, 24]} />
        <meshStandardMaterial color="#c9a26b" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position-y={1.01}>
        <cylinderGeometry args={[0.035, 0.035, 0.12, 12]} />
        <meshStandardMaterial color="#c9a26b" metalness={1} roughness={0.25} />
      </mesh>
    </group>
  );
}

function Rig() {
  const group = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    const narrow = Math.min(1, state.viewport.width / 11);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.4 * narrow, 2, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, state.pointer.x * 0.5 + state.clock.elapsedTime * 0.05, 2, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, -state.pointer.y * 0.12, 2, dt);
  });
  return (
    <group ref={group} position={[2.4, -1.1, 0]}>
      <Bottle />
      <Aroma />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0.6, 8], fov: 42 }}>
      <color attach="background" args={[BG]} />
      <ambientLight intensity={0.4} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[6, 2, 1]} color="#ffe9d6" />
        <Lightformer form="rect" intensity={2} position={[-4, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} color="#b690d8" />
        <Lightformer form="rect" intensity={2} position={[4, 0, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} color="#e7c6a4" />
      </Environment>
      <Rig />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.65} />
        <Vignette darkness={0.75} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
