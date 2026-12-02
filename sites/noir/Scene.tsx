"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { EffectComposer, Noise, Vignette, Bloom } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";

function Chrome() {
  const group = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    const p = scrollState.progress;
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, p * Math.PI * 3 + state.pointer.y * 0.3, 3, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, p * Math.PI * 2 + state.pointer.x * 0.5, 3, dt);
    // 序盤は右、中盤は左奥、終盤は中央へ
    const x = p < 0.5 ? THREE.MathUtils.lerp(1.6, -1.8, p * 2) : THREE.MathUtils.lerp(-1.8, 0, (p - 0.5) * 2);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, x, 2, dt);
    group.current.position.z = THREE.MathUtils.damp(group.current.position.z, -Math.sin(p * Math.PI) * 2, 2, dt);
  });
  return (
    <group ref={group} position={[1.6, 0, 0]}>
      <Float speed={1.5} rotationIntensity={0.6} floatIntensity={1}>
        <mesh>
          <torusKnotGeometry args={[0.85, 0.24, 256, 32, 2, 3]} />
          <meshStandardMaterial color="#d9d4cc" metalness={1} roughness={0.08} />
        </mesh>
      </Float>
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 6], fov: 40 }}>
      <color attach="background" args={["#0a0a0a"]} />
      <Environment resolution={512}>
        <Lightformer form="rect" intensity={4} position={[0, 4, -2]} scale={[10, 1, 1]} />
        <Lightformer form="rect" intensity={2} position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[8, 1.5, 1]} />
        <Lightformer form="rect" intensity={2} color="#b89b72" position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[8, 1.5, 1]} />
        <Lightformer form="circle" intensity={6} position={[0, 0, 6]} scale={1.5} />
      </Environment>
      <Chrome />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.4} luminanceThreshold={0.85} />
        <Noise opacity={0.08} />
        <Vignette darkness={0.9} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
