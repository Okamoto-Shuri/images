"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import type { BloomEffect } from "postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { engine } from "./engine";

const BINS = 64;

// 毎フレーム、アナライザーの周波数データとトラックごとの減衰値を読み、ここに入れておく
const audio = {
  bins: new Uint8Array(BINS),
  raw: new Uint8Array(128),
  kick: 0,
  snare: 0,
  hat: 0,
  bass: 0,
  level: 0,
};

function Listener() {
  useFrame(() => {
    const a = engine.analyser;
    if (a && engine.playing) {
      a.getByteFrequencyData(audio.raw);
      audio.bins.set(audio.raw.subarray(0, BINS));
    } else {
      // 止まっているときは、ゆっくり静かになっていく
      for (let i = 0; i < BINS; i++) audio.bins[i] = Math.floor(audio.bins[i] * 0.92);
    }
    audio.kick = engine.envelope("kick", 7);
    audio.snare = engine.envelope("snare", 9);
    audio.hat = engine.envelope("hat", 22);
    audio.bass = engine.envelope("bass", 5);
    let sum = 0;
    for (let i = 0; i < BINS; i++) sum += audio.bins[i];
    audio.level = sum / BINS / 255;
  });
  return null;
}

const CORE_VERT = /* glsl */ `
uniform sampler2D uBins;
uniform float uTime, uKick, uBass;
varying float vAmp;
varying vec3 vN;
varying vec3 vView;
void main() {
  vec3 n = normalize(normal);
  // 球の向きで、どの周波数帯を読むかを決める（低音は赤道、高音は極）
  float lat = acos(clamp(n.y, -1.0, 1.0)) / 3.14159;
  float lon = atan(n.z, n.x) / 6.28318 + 0.5;
  float band = abs(lat - 0.5) * 2.0 * 0.85 + sin(lon * 6.28318 * 3.0 + uTime * 0.4) * 0.05;
  float amp = texture2D(uBins, vec2(clamp(band, 0.0, 1.0), 0.5)).r;
  float wobble = sin(position.x * 3.1 + uTime * 1.3) * sin(position.y * 2.7 - uTime) * sin(position.z * 3.3 + uTime * 0.7);
  vAmp = amp;
  vec3 p = position + n * (amp * 0.42 + uKick * 0.16 + wobble * (0.06 + uBass * 0.1));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * n);
  vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const CORE_FRAG = /* glsl */ `
uniform float uKick, uSnare;
varying float vAmp;
varying vec3 vN;
varying vec3 vView;
void main() {
  float fres = pow(1.0 - max(dot(normalize(vN), vView), 0.0), 2.2);
  vec3 low = vec3(0.56, 0.48, 1.0);
  vec3 mid = vec3(1.0, 0.36, 0.23);
  vec3 high = vec3(0.37, 0.94, 0.78);
  vec3 col = mix(low, mid, smoothstep(0.2, 0.6, vAmp));
  col = mix(col, high, smoothstep(0.65, 0.95, vAmp));
  vec3 c = col * (0.06 + fres * 0.9) + col * vAmp * 0.25;
  c += vec3(1.0, 0.85, 0.6) * uKick * fres * 0.5;
  c += vec3(1.0, 0.9, 0.3) * uSnare * 0.08;
  gl_FragColor = vec4(c, 1.0);
}`;

function Core() {
  const mesh = useRef<THREE.Mesh>(null!);
  const tex = useMemo(() => {
    const t = new THREE.DataTexture(audio.bins, BINS, 1, THREE.RedFormat, THREE.UnsignedByteType);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: CORE_VERT,
        fragmentShader: CORE_FRAG,
        uniforms: { uBins: { value: tex }, uTime: { value: 0 }, uKick: { value: 0 }, uSnare: { value: 0 }, uBass: { value: 0 } },
      }),
    [tex],
  );
  useFrame((state, dt) => {
    tex.needsUpdate = true;
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    mat.uniforms.uKick.value = audio.kick;
    mat.uniforms.uSnare.value = audio.snare;
    mat.uniforms.uBass.value = audio.bass;
    mesh.current.rotation.y += dt * (0.12 + audio.level * 0.8);
    mesh.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.2) * 0.3;
    const s = 1 + audio.kick * 0.08;
    mesh.current.scale.setScalar(s);
  });
  return (
    <mesh ref={mesh} material={mat}>
      <icosahedronGeometry args={[1.25, 64]} />
    </mesh>
  );
}

/** 周りを囲む64本のバー。周波数ごとの大きさで伸びる */
function Ring() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const color = useMemo(() => new THREE.Color(), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < BINS; i++) {
      const a = (i / BINS) * Math.PI * 2 + t * 0.05;
      const v = audio.bins[i] / 255;
      const h = 0.05 + v * 1.2;
      const r = 2.5 + audio.kick * 0.15;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a);
      m.compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), q, new THREE.Vector3(1, h, 1));
      m.setPosition(Math.cos(a) * r, h / 2 - 0.9, Math.sin(a) * r);
      ref.current.setMatrixAt(i, m);
      color.setHSL(0.72 - v * 0.62, 0.9, 0.35 + v * 0.35).multiplyScalar(0.7 + v * 0.9);
      ref.current.setColorAt(i, color);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor!.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, BINS]}>
      <boxGeometry args={[0.07, 1, 0.07]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** ハイハットで跳ねる、細かい粒 */
function Sparks() {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const p = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(3 + Math.random() * 4);
      p.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    ref.current.rotation.y -= dt * 0.03;
    ref.current.scale.setScalar(1 + audio.hat * 0.05);
    (ref.current.material as THREE.PointsMaterial).opacity = 0.25 + audio.hat * 0.6;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.035} color="#5ef0c8" transparent opacity={0.3} depthWrite={false} />
    </points>
  );
}

function Rig({ bloom }: { bloom: React.RefObject<BloomEffect | null> }) {
  useFrame((state, dt) => {
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 1.2, 2, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, 1.2 + state.pointer.y * 0.6, 2, dt);
    cam.lookAt(0, 0, 0);
    if (bloom.current) bloom.current.intensity = 0.35 + audio.kick * 0.9 + audio.snare * 0.3;
  });
  return null;
}

export default function Scene() {
  const bloom = useRef<BloomEffect>(null);
  return (
    <FixedCanvas camera={{ position: [0, 1.2, 7.5], fov: 42 }}>
      <color attach="background" args={["#07060c"]} />
      <Listener />
      <group position={[2.6, 0.9, -1]} scale={0.85}>
        <Core />
        <Ring />
      </group>
      <Sparks />
      <Rig bloom={bloom} />
      <EffectComposer>
        <Bloom ref={bloom} intensity={0.6} luminanceThreshold={0.55} mipmapBlur />
        <Vignette offset={0.2} darkness={0.8} />
      </EffectComposer>
    </FixedCanvas>
  );
}
