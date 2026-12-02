"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, TiltShift2, Vignette, Noise } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { kohiState, roastColor } from "./state";

const COUNT = 70;

// 球を潰して中央に溝を掘り、コーヒー豆の形にする
function useBeanGeometry() {
  return useMemo(() => {
    const g = new THREE.SphereGeometry(1, 48, 48);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      let y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) y -= 0.35 * Math.exp(-(x * x) / 0.012) * y;
      pos.setXYZ(i, x * 0.72, y * 0.55, z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
}

function Beans() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geo = useBeanGeometry();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const speed = useRef(1);
  const mat = useRef<THREE.MeshStandardMaterial>(null!);
  const col = useMemo(() => new THREE.Color(), []);
  const beans = useMemo(
    () =>
      Array.from({ length: COUNT }, () => ({
        x: THREE.MathUtils.randFloatSpread(12),
        y: THREE.MathUtils.randFloatSpread(14),
        z: THREE.MathUtils.randFloat(-8, 3),
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        spin: THREE.MathUtils.randFloat(0.2, 1),
        fall: THREE.MathUtils.randFloat(0.3, 0.8),
        s: THREE.MathUtils.randFloat(0.18, 0.32),
      })),
    []
  );

  useFrame((state, dt) => {
    // 焙煎体験の火力で、焙煎機のドラムの中のように豆が速く舞う
    speed.current = THREE.MathUtils.damp(speed.current, 1 + Math.min(Math.abs(scrollState.velocity) * 0.25, 10) + kohiState.heat * 5, 3, dt);
    mat.current.color.lerp(roastColor(kohiState.dev, col), 1 - Math.pow(0.05, dt));
    // 焦げるほど表面の油が浮いて、つやが出る
    mat.current.roughness = THREE.MathUtils.lerp(0.6, 0.18, THREE.MathUtils.clamp(kohiState.dev, 0, 1));
    beans.forEach((b, i) => {
      b.y -= b.fall * speed.current * dt;
      b.rx += b.spin * dt * speed.current * 0.6;
      b.ry += b.spin * dt * 0.5;
      if (b.y < -7) b.y = 7;
      // ハゼのあいだは、豆がところどころ小さく跳ねる
      const pop = kohiState.crack > 0 && Math.random() < kohiState.crack * 0.04 ? (Math.random() - 0.5) * 0.3 : 0;
      dummy.position.set(b.x + state.pointer.x * (b.z + 8) * 0.05 + pop, b.y + Math.abs(pop), b.z);
      dummy.rotation.set(b.rx, b.ry, 0);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[geo, undefined, COUNT]}>
      <meshStandardMaterial ref={mat} color="#5a3620" roughness={0.35} metalness={0.1} />
    </instancedMesh>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 8], fov: 40 }}>
      <color attach="background" args={["#1b120c"]} />
      <ambientLight intensity={0.3} />
      <spotLight position={[5, 8, 6]} angle={0.5} penumbra={1} intensity={120} color="#ffd2a0" />
      <pointLight position={[-6, -2, 2]} intensity={20} color="#c68b59" />
      <Environment resolution={128} environmentIntensity={0.5}>
        <Lightformer form="rect" intensity={2} color="#ffcf9e" position={[0, 4, 4]} scale={[8, 2, 1]} />
        <Lightformer form="circle" intensity={1.5} color="#c68b59" position={[-5, 0, 2]} scale={3} />
      </Environment>
      <Beans />
      <EffectComposer>
        <TiltShift2 blur={0.25} taper={0.6} />
        <Noise opacity={0.06} />
        <Vignette darkness={0.75} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
