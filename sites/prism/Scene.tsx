"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer, MeshTransmissionMaterial, Float } from "@react-three/drei";
import { EffectComposer, Bloom, Noise, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { CATEGORIES, prismState } from "./state";

const STRIPES = ["#ff4d6d", "#ffb347", "#fff275", "#7cf5c4", "#4dc9ff", "#8b7bff"];

function Prism() {
  const ref = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    const p = scrollState.progress;
    const s = prismState.spectrum;
    // 分光の節では、三角形の面をこちらへ向けて左寄りに止まる（回転は一周ぶんの近い角度へそろえる）
    const spin = p * Math.PI * 4 + state.pointer.x * 0.6;
    const face = Math.round(ref.current.rotation.y / (Math.PI * 2)) * Math.PI * 2;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, THREE.MathUtils.lerp(spin, face, s), 3, dt);
    ref.current.rotation.z = THREE.MathUtils.damp(ref.current.rotation.z, (Math.sin(p * Math.PI) * 0.6 + state.pointer.y * 0.2) * (1 - s), 3, dt);
    ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, THREE.MathUtils.lerp(1.8 * Math.cos(p * Math.PI * 2), BEAM_ORIGIN_X, s), 2 + s * 4, dt);
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, THREE.MathUtils.lerp(0, BEAM_Y, s), 2, dt);
  });
  return (
    <group ref={ref} position={[1.8, 0, 0]}>
      <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.6}>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[1.25, 1.25, 2.6, 3]} />
          <MeshTransmissionMaterial
            samples={6}
            resolution={512}
            thickness={1.4}
            roughness={0.02}
            ior={1.5}
            chromaticAberration={0.9}
            anisotropicBlur={0.2}
            distortion={0.2}
            distortionScale={0.4}
            temporalDistortion={0.1}
            backside
            backsideThickness={0.6}
          />
        </mesh>
      </Float>
    </group>
  );
}

const BEAM_ORIGIN_X = 0.6;
const BEAM_Y = -0.2;

// 板を左端基準にして、scale.x がそのまま長さになるようにする
function useBeamGeometry() {
  return useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), []);
}

// 収入という白い光がプリズムに入り、4色の光に分かれて右へ抜ける。光の太さが配分の割合
function Beams() {
  const geo = useBeamGeometry();
  const inRef = useRef<THREE.Mesh>(null!);
  const outs = useRef<THREE.Mesh[]>([]);
  const glows = useRef<THREE.Mesh[]>([]);
  const shown = useRef([0, 0, 0, 0]);
  const width = useRef(0);

  useFrame((state, dt) => {
    const s = prismState.spectrum;
    prismState.pulse = THREE.MathUtils.damp(prismState.pulse, 0, 2.5, dt);
    const pulse = prismState.pulse;
    const vp = state.viewport;
    // 月収 10〜100万円を、光の太さ 0.05〜0.28 にあてる
    const w = THREE.MathUtils.mapLinear(THREE.MathUtils.clamp(prismState.income, 100000, 1000000), 100000, 1000000, 0.05, 0.28);
    width.current = THREE.MathUtils.damp(width.current, w, 6, dt);
    const W = width.current * (1 + pulse * 0.6);

    const left = -vp.width / 2 - 1;
    const len = BEAM_ORIGIN_X - left;
    inRef.current.position.set(left, BEAM_Y - Math.tan(-0.08) * len, 0.1);
    inRef.current.rotation.z = -0.08;
    inRef.current.scale.set(len, W, 1);
    (inRef.current.material as THREE.MeshBasicMaterial).opacity = s * (0.85 + pulse * 0.15);

    // 光線は上から生活費・貯蓄・投資・自由の順に扇形に開く。広がり全体が太さの合計になる
    const total = prismState.alloc.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    prismState.alloc.forEach((v, i) => {
      shown.current[i] = THREE.MathUtils.damp(shown.current[i], v / total, 8, dt);
      const f = shown.current[i];
      const mid = acc + f / 2;
      acc += f;
      const ang = 0.42 - mid * 0.84;
      const m = outs.current[i];
      const g = glows.current[i];
      const L = vp.width / 2 + 2 - BEAM_ORIGIN_X;
      m.position.set(BEAM_ORIGIN_X, BEAM_Y, 0.1);
      m.rotation.z = ang;
      m.scale.set(L, Math.max(0.004, f * W * 4.2), 1);
      (m.material as THREE.MeshBasicMaterial).opacity = s * (0.9 + pulse * 0.1);
      g.position.copy(m.position);
      g.rotation.z = ang;
      g.scale.set(L, Math.max(0.004, f * W * 4.2) * 1.8, 1);
      (g.material as THREE.MeshBasicMaterial).opacity = s * (0.08 + pulse * 0.2);
      const xe = vp.width / 2 - 1.4;
      prismState.labelY[i] = 0.5 - (BEAM_Y + Math.tan(ang) * (xe - m.position.x)) / vp.height;
    });
  });

  return (
    <group>
      <mesh ref={inRef} geometry={geo}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {CATEGORIES.map((c, i) => (
        <group key={c.k}>
          <mesh ref={(el) => { if (el) outs.current[i] = el; }} geometry={geo}>
            <meshBasicMaterial color={c.c} transparent opacity={0} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh ref={(el) => { if (el) glows.current[i] = el; }} geometry={geo}>
            <meshBasicMaterial color={c.c} transparent opacity={0} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Stripes() {
  const ref = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    ref.current.position.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.6;
    // 分光の節では、光線の邪魔にならないよう背景の縞を下げる
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, prismState.spectrum * -14, 3, dt);
  });
  return (
    <group ref={ref} position={[0, 0, -3]} rotation-z={-0.35}>
      {STRIPES.map((c, i) => (
        <mesh key={c} position={[0, (i - 2.5) * 0.45, 0]}>
          <planeGeometry args={[18, 0.14]} />
          <meshBasicMaterial color={c} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 7], fov: 40 }}>
      <color attach="background" args={["#06070b"]} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={5} position={[0, 5, -5]} scale={[10, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#7cf5c4" position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#8b7bff" position={[5, 0, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
      </Environment>
      <Stripes />
      <Beams />
      <Prism />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.6} />
        <Noise opacity={0.04} />
        <Vignette darkness={0.8} offset={0.2} />
      </EffectComposer>
    </FixedCanvas>
  );
}
