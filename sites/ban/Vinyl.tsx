"use client";

import { canvasDpr } from "@/lib/device";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { Rec } from "./records";
import { spin } from "./sound";

/** 溝のテクスチャ。細い同心円を、少しずつ明るさを変えて描く */
function makeGrooves() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0c0c0d";
  g.fillRect(0, 0, 1024, 1024);
  for (let r = 180; r < 510; r += 1.6) {
    g.strokeStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.05})`;
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(512, 512, r, 0, Math.PI * 2);
    g.stroke();
  }
  // 曲間の、溝のない帯
  [260, 330, 400, 460].forEach((r) => {
    g.strokeStyle = "rgba(0,0,0,0.9)";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(512, 512, r, 0, Math.PI * 2);
    g.stroke();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** レーベル。日本語の題と演者名を刷るので、2D の Canvas で描いてテクスチャにする */
function makeLabel(rec: Rec) {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  const [ink, paper, accent] = rec.colors;
  g.fillStyle = paper;
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = ink;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(512, 512, 470, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = "center";
  g.fillStyle = ink;
  g.font = "700 46px 'Helvetica Neue', Arial, sans-serif";
  g.fillText("B A N   R E C O R D S", 512, 220);
  g.fillStyle = accent === paper ? ink : accent;
  g.font = "800 120px 'Hiragino Mincho ProN', 'Yu Mincho', serif";
  g.fillText(rec.title.length > 7 ? rec.title.slice(0, 7) + "…" : rec.title, 512, 390);
  g.fillStyle = ink;
  g.font = "500 54px 'Hiragino Sans', 'Yu Gothic', sans-serif";
  g.fillText(rec.artist, 512, 470);
  g.font = "700 44px 'Helvetica Neue', Arial, sans-serif";
  g.fillText("SIDE A", 250, 620);
  g.fillText("33⅓", 774, 620);
  g.font = "500 40px 'Helvetica Neue', Arial, sans-serif";
  g.fillText(`BAN-${rec.id.slice(1)} · ${rec.year}`, 512, 800);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 盤の回転。モーターの速さへ戻ろうとしつつ、ドラッグ中は手の動きに従う

function Disc({ rec, playing, rpm }: { rec: Rec; playing: boolean; rpm: number }) {
  const group = useRef<THREE.Group>(null!);
  const grooves = useMemo(makeGrooves, []);
  const label = useMemo(() => makeLabel(rec), [rec]);
  // シティポップだけ、色つきの盤にする
  const colored = rec.genre === "CITY POP";

  useFrame((_, dt) => {
    const motor = playing ? (rpm / 60) * Math.PI * 2 : 0;
    if (!spin.grab) {
      spin.vel = THREE.MathUtils.damp(spin.vel, motor, playing ? 1.6 : 0.8, dt);
      spin.angle += spin.vel * dt;
    } else spin.vel *= Math.exp(-dt * 10); // つかんだまま指を止めると、盤も止まる
    group.current.rotation.y = -spin.angle;
  });

  const angleOf = (e: ThreeEvent<PointerEvent>) => Math.atan2(e.point.z, e.point.x);
  return (
    <group
      ref={group}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.target as Element).setPointerCapture?.(e.pointerId);
        spin.grab = true;
        spin.last = angleOf(e);
        document.body.style.cursor = "grabbing";
      }}
      onPointerMove={(e) => {
        if (!spin.grab) return;
        let d = angleOf(e) - spin.last;
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        spin.last = angleOf(e);
        spin.angle -= d;
        spin.vel = -d * 60;
      }}
      onPointerUp={(e) => {
        (e.target as Element).releasePointerCapture?.(e.pointerId);
        spin.grab = false;
        document.body.style.cursor = "";
      }}
    >
      <mesh>
        <cylinderGeometry args={[1.5, 1.5, 0.018, 128]} />
        {colored ? (
          <meshPhysicalMaterial color={rec.colors[0]} roughness={0.25} transmission={0.4} thickness={0.1} clearcoat={1} />
        ) : (
          <meshStandardMaterial color="#0c0c0d" roughness={0.4} />
        )}
      </mesh>
      <mesh position-y={0.0095} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.52, 1.49, 128]} />
        <meshPhysicalMaterial
          map={grooves}
          color={colored ? rec.colors[0] : "#ffffff"}
          roughness={0.32}
          clearcoat={1}
          clearcoatRoughness={0.15}
          transparent={colored}
          opacity={colored ? 0.85 : 1}
        />
      </mesh>
      {/* レーベル */}
      <mesh position-y={0.0105} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.52, 96]} />
        <meshStandardMaterial roughness={0.75} map={label} />
      </mesh>
      <mesh position-y={0.02}>
        <cylinderGeometry args={[0.035, 0.035, 0.05, 24]} />
        <meshStandardMaterial color="#d9d9d9" metalness={1} roughness={0.2} />
      </mesh>
    </group>
  );
}

/** トーンアーム。再生すると、盤の上へ回り込んで針を落とす */
function Arm({ playing }: { playing: boolean }) {
  const pivot = useRef<THREE.Group>(null!);
  const lift = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    pivot.current.rotation.y = THREE.MathUtils.damp(pivot.current.rotation.y, playing ? 0.52 : 0.02, 3, dt);
    lift.current.rotation.z = THREE.MathUtils.damp(lift.current.rotation.z, playing ? 0 : 0.06, 4, dt);
  });
  const metal = <meshStandardMaterial color="#cfd2d6" metalness={1} roughness={0.22} />;
  return (
    <group position={[1.85, 0.12, -1.25]}>
      <mesh position-y={-0.06}>
        <cylinderGeometry args={[0.16, 0.18, 0.12, 32]} />
        {metal}
      </mesh>
      <group ref={pivot}>
        <group ref={lift}>
          {/* アームは -x 方向へ伸ばし、先で少し曲げる */}
          <mesh position={[-0.95, 0.06, 0.4]} rotation-y={-0.4} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.025, 0.025, 2.1, 16]} />
            {metal}
          </mesh>
          <mesh position={[-1.9, 0.04, 0.82]} rotation-y={-0.9}>
            <boxGeometry args={[0.26, 0.05, 0.12]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
          </mesh>
          <mesh position={[0.25, 0.06, -0.1]}>
            <cylinderGeometry args={[0.09, 0.09, 0.14, 24]} />
            {metal}
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function Vinyl({ rec, playing, rpm }: { rec: Rec; playing: boolean; rpm: number }) {
  return (
    <Canvas
      dpr={canvasDpr(2)}
      camera={{ position: [0.3, 4.1, 3.9], fov: 36 }}
      gl={{ alpha: true, antialias: true }}
      onCreated={({ camera }) => camera.lookAt(0.2, 0, 0)}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 5, 3]} intensity={1.6} />
      <Environment resolution={256}>
        {/* 真上に置くと盤が鏡のように白く光るので、奥に細い帯を置いて、溝に沿った光の筋だけを映す */}
        <Lightformer form="rect" intensity={1.6} position={[0, 2.5, -5]} scale={[8, 0.35, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[-4, 1.5, 1]} rotation-y={Math.PI / 2} scale={[3, 0.5, 1]} />
      </Environment>
      <Disc rec={rec} playing={playing} rpm={rpm} />
      <Arm playing={playing} />
    </Canvas>
  );
}
