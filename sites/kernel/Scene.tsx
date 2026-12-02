"use client";

import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { AsciiRenderer } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";

export type Model = "globe" | "lock" | "shield";

// 画面には WebGL の絵は出さず、AsciiRenderer が明るさを文字に置き換えて DOM に描く。
// 文字で読み取れるよう、形ははっきりした陰影をつける

function Globe({ scanning }: { scanning: boolean }) {
  const g = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const nodes = useMemo(() => Array.from({ length: 14 }, () => new THREE.Vector3().randomDirection().multiplyScalar(1.62)), []);
  useFrame((state, dt) => {
    g.current.rotation.y += dt * (scanning ? 1.4 : 0.25);
    g.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.2;
    // 走査線のように、上下に行き来する輪
    ring.current.position.y = Math.sin(state.clock.elapsedTime * (scanning ? 3 : 0.8)) * 1.5;
    const r = Math.sqrt(Math.max(0, 1.6 * 1.6 - ring.current.position.y ** 2));
    ring.current.scale.setScalar(r + 0.02);
  });
  return (
    <group ref={g}>
      <mesh>
        <sphereGeometry args={[1.6, 48, 32]} />
        <meshStandardMaterial color="#666" roughness={0.9} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.62, 24, 16]} />
        <meshBasicMaterial color="#fff" wireframe />
      </mesh>
      {nodes.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshBasicMaterial color="#fff" />
        </mesh>
      ))}
      <mesh ref={ring} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1, 0.03, 8, 64]} />
        <meshBasicMaterial color="#fff" />
      </mesh>
    </group>
  );
}

function Lock() {
  const g = useRef<THREE.Group>(null!);
  const shackle = useRef<THREE.Mesh>(null!);
  useFrame((state, dt) => {
    g.current.rotation.y += dt * 0.5;
    // ときどき掛け金が外れかけて、また閉まる
    const t = state.clock.elapsedTime % 4;
    shackle.current.position.y = 0.75 + (t > 3 ? Math.sin((t - 3) * Math.PI) * 0.35 : 0);
  });
  return (
    <group ref={g} position-y={-0.3}>
      <mesh>
        <boxGeometry args={[1.9, 1.5, 0.8]} />
        <meshStandardMaterial color="#aaa" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.1, 0.41]}>
        <cylinderGeometry args={[0.16, 0.16, 0.05, 24]} />
        <meshBasicMaterial color="#000" />
      </mesh>
      <mesh position={[0, -0.2, 0.41]}>
        <boxGeometry args={[0.1, 0.4, 0.05]} />
        <meshBasicMaterial color="#000" />
      </mesh>
      <mesh ref={shackle} position-y={0.75}>
        <torusGeometry args={[0.62, 0.16, 16, 48, Math.PI]} />
        <meshStandardMaterial color="#ddd" roughness={0.3} />
      </mesh>
    </group>
  );
}

function Shield() {
  const g = useRef<THREE.Group>(null!);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 1.6);
    s.quadraticCurveTo(0.9, 1.35, 1.35, 1.35);
    s.quadraticCurveTo(1.4, -0.4, 0, -1.7);
    s.quadraticCurveTo(-1.4, -0.4, -1.35, 1.35);
    s.quadraticCurveTo(-0.9, 1.35, 0, 1.6);
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4 });
    e.center();
    return e;
  }, []);
  const check = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.6, 0.05);
    s.lineTo(-0.2, -0.4);
    s.lineTo(0.65, 0.55);
    s.lineTo(0.5, 0.7);
    s.lineTo(-0.2, -0.1);
    s.lineTo(-0.45, 0.2);
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false });
    return e;
  }, []);
  useFrame((state) => {
    g.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.7;
  });
  return (
    <group ref={g}>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#999" roughness={0.35} />
      </mesh>
      <mesh geometry={check} position-z={0.28}>
        <meshBasicMaterial color="#fff" />
      </mesh>
    </group>
  );
}

function Swap({ model, scanning }: { model: Model; scanning: boolean }) {
  const g = useRef<THREE.Group>(null!);
  const [shown, setShown] = useState<Model>(model);
  const scale = useRef(1);
  // 形を切り替えるときは、一度縮めてから入れ替える
  useFrame((_, dt) => {
    const target = shown === model ? 1 : 0;
    scale.current = THREE.MathUtils.damp(scale.current, target, 8, dt);
    if (scale.current < 0.02 && shown !== model) setShown(model);
    g.current.scale.setScalar(Math.max(0.001, scale.current));
  });
  return (
    <group ref={g}>
      {shown === "globe" && <Globe scanning={scanning} />}
      {shown === "lock" && <Lock />}
      {shown === "shield" && <Shield />}
    </group>
  );
}

function Rig() {
  useFrame((state, dt) => {
    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, state.pointer.x * 0.8, 2, dt);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, state.pointer.y * 0.5, 2, dt);
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function Scene({ model, scanning, compact }: { model: Model; scanning: boolean; compact: boolean }) {
  return (
    <FixedCanvas camera={{ position: [0, 0, 5.2], fov: 45 }}>
      <color attach="background" args={["#000"]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 2, 4]} intensity={2.6} />
      <directionalLight position={[-4, -1, -2]} intensity={0.5} />
      {/* 横長の画面では右に寄せ、左の端末と重ならないようにする */}
      <group position-x={compact ? 0 : 1.9}>
        <Swap model={model} scanning={scanning} />
      </group>
      <Rig />
      <AsciiRenderer fgColor="#39ff88" bgColor="transparent" characters=" .:-=+*#%@" resolution={compact ? 0.14 : 0.19} invert />
    </FixedCanvas>
  );
}
