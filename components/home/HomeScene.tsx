"use client";

import { useRef, type ComponentRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { MeshDistortMaterial, Sparkles, Float, Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Noise, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { homeState } from "./state";

function Orb() {
  const mesh = useRef<THREE.Mesh>(null!);
  const mat = useRef<ComponentRef<typeof MeshDistortMaterial>>(null!);
  const ring = useRef<THREE.Mesh>(null!);

  useFrame((state, dt) => {
    const p = scrollState.progress;
    const t = state.clock.elapsedTime;
    mat.current.color.lerp(homeState.target, 1 - Math.pow(0.02, dt));
    mat.current.emissive.lerp(homeState.accent, 1 - Math.pow(0.02, dt));
    mat.current.distort = THREE.MathUtils.damp(mat.current.distort, 0.35 + Math.min(Math.abs(scrollState.velocity) * 0.02, 0.4), 4, dt);
    mesh.current.rotation.y = t * 0.15 + p * Math.PI * 2;
    mesh.current.position.x = THREE.MathUtils.damp(mesh.current.position.x, 1.8 - p * 3.6 + state.pointer.x * 0.3, 3, dt);
    mesh.current.position.y = THREE.MathUtils.damp(mesh.current.position.y, state.pointer.y * 0.3 - p * 1.2, 3, dt);
    ring.current.rotation.x = Math.PI / 2.3 + Math.sin(t * 0.3) * 0.2;
    ring.current.rotation.z = t * 0.2;
    ring.current.position.copy(mesh.current.position);
  });

  return (
    <>
      <mesh ref={mesh} position={[1.8, 0, 0]}>
        <icosahedronGeometry args={[1.25, 64]} />
        <MeshDistortMaterial
          ref={mat}
          color="#7b5cff"
          emissive="#ff7ad9"
          emissiveIntensity={0.25}
          roughness={0.15}
          metalness={0.4}
          distort={0.35}
          speed={1.8}
        />
      </mesh>
      <mesh ref={ring}>
        <torusGeometry args={[2.4, 0.01, 16, 200]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
      </mesh>
    </>
  );
}

function Debris() {
  const shapes = Array.from({ length: 14 }, (_, i) => ({
    pos: [Math.sin(i * 1.7) * 6, Math.cos(i * 2.3) * 3.5, -2 - (i % 4)] as [number, number, number],
    scale: 0.12 + (i % 5) * 0.05,
    geo: i % 3,
  }));
  return (
    <>
      {shapes.map((s, i) => (
        <Float key={i} speed={1 + (i % 3)} rotationIntensity={2} floatIntensity={2}>
          <mesh position={s.pos} scale={s.scale}>
            {s.geo === 0 ? <octahedronGeometry /> : s.geo === 1 ? <torusGeometry args={[1, 0.35, 16, 32]} /> : <boxGeometry />}
            <meshStandardMaterial color="#ffffff" metalness={1} roughness={0.1} />
          </mesh>
        </Float>
      ))}
    </>
  );
}

export default function HomeScene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 6], fov: 45 }}>
      <color attach="background" args={["#050505"]} />
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 4, 5]} intensity={2} />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#b7a3ff" position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#ff9ce3" position={[5, 0, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
      </Environment>
      <Orb />
      <Debris />
      <Sparkles count={160} scale={[14, 8, 6]} size={2} speed={0.4} opacity={0.6} />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.6} />
        <Noise opacity={0.05} />
        <Vignette darkness={0.7} offset={0.3} />
      </EffectComposer>
    </FixedCanvas>
  );
}
