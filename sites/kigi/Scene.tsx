"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";
import { FABRICS, WOODS, kigiState } from "./state";
import { buildChair, grainTexture, weaveTexture } from "./chair";

const BG = "#efe8dc";

const tmpColor = new THREE.Color();
const tmpAged = new THREE.Color();

function Chair() {
  const group = useRef<THREE.Group>(null!);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const parts = useMemo(buildChair, []);
  const done = useRef(0);
  const { wood, fabric, felt } = useMemo(() => {
    const grain = grainTexture();
    const weave = weaveTexture();
    return {
      // オイル仕上げを想定して、塗膜の艶は控えめにする
      wood: new THREE.MeshPhysicalMaterial({ map: grain, bumpMap: grain, bumpScale: 0.6, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.45, color: WOODS[0].color }),
      fabric: new THREE.MeshPhysicalMaterial({ map: weave, bumpMap: weave, bumpScale: 1.2, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color("#fff6ea"), color: FABRICS[0].color }),
      felt: new THREE.MeshStandardMaterial({ color: "#4a4540", roughness: 1 }),
    };
  }, []);

  useFrame((state, dt) => {
    done.current = THREE.MathUtils.damp(done.current, kigiState.assemble, 3, dt);
    const a = done.current;
    const t = state.clock.elapsedTime;
    // 経年変化：木は20年でその樹種らしい色へ、布は日に焼けて淡くなる。使い込むほど木の表面につやが出る
    const age = kigiState.years / 20;
    const w = WOODS[kigiState.wood];
    wood.color.lerp(tmpColor.set(w.color).lerp(tmpAged.set(w.aged), age), 1 - Math.pow(0.01, dt));
    fabric.color.lerp(tmpColor.set(FABRICS[kigiState.fabric].color).lerp(tmpAged.set("#d8cdb8"), age * 0.35), 1 - Math.pow(0.01, dt));
    wood.clearcoat = THREE.MathUtils.damp(wood.clearcoat, 0.18 + age * 0.5, 3, dt);
    wood.clearcoatRoughness = THREE.MathUtils.damp(wood.clearcoatRoughness, 0.45 - age * 0.25, 3, dt);

    parts.forEach((p, i) => {
      const m = meshes.current[i];
      if (!m) return;
      const k = THREE.MathUtils.smootherstep(THREE.MathUtils.clamp((a - p.delay) / 0.22, 0, 1), 0, 1);
      const f = (1 - k) * 0.65;
      // 組み上がる前は、ゆっくり漂いながら回っている
      m.position.set(p.center[0] + p.from[0] * f, p.center[1] + p.from[1] * f + Math.sin(t * 0.8 + i) * 0.02 * f, p.center[2] + p.from[2] * f);
      m.rotation.set(f * Math.sin(i * 2.1) * 0.9, f * Math.cos(i * 1.3) * 0.9, f * Math.sin(i * 0.7) * 0.6);
    });

    const narrow = Math.min(1, state.viewport.width / 11);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.3 * narrow, 2, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, -0.7 + t * 0.12 + state.pointer.x * 0.4, 2, dt);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0.15 - state.pointer.y * 0.1, 2, dt);
  });

  return (
    <group ref={group} position={[2.3, -1.35, 0]} scale={3.4}>
      {parts.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          geometry={p.geo}
          material={p.mat === "wood" ? wood : p.mat === "fabric" ? fabric : felt}
        />
      ))}
      <ContactShadows position-y={-0.002} opacity={0.45} scale={1.8} blur={2.2} far={1} resolution={1024} color="#6b4a2f" />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0.8, 8], fov: 40 }} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 9, 18]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[4, 6, 5]} intensity={1.8} color="#fff1dc" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.5} position={[3, 4, 4]} scale={[6, 3, 1]} color="#fff4e6" />
        <Lightformer form="rect" intensity={1.2} position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[0, -3, 0]} rotation-x={-Math.PI / 2} scale={[8, 8, 1]} color="#e4d4bc" />
      </Environment>
      <Chair />
    </FixedCanvas>
  );
}
