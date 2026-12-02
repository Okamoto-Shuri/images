"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, DepthOfField, Bloom, Vignette } from "@react-three/postprocessing";
import type { DepthOfFieldEffect } from "postprocessing";
import gsap from "gsap";
import FixedCanvas from "@/components/FixedCanvas";
import { bokehScale, focalState, focus, focusRange, view } from "./state";

/* ---------- 駒と花瓶（旋盤で削るように、断面の輪郭を回して作る） ---------- */

const lathe = (pts: [number, number][], seg = 48) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

const PAWN = lathe([
  [0, 0],
  [0.26, 0],
  [0.26, 0.05],
  [0.22, 0.08],
  [0.2, 0.12],
  [0.14, 0.16],
  [0.1, 0.3],
  [0.085, 0.42],
  [0.14, 0.45],
  [0.14, 0.48],
  [0.07, 0.5],
  [0.12, 0.54],
  [0.135, 0.6],
  [0.12, 0.67],
  [0.07, 0.71],
  [0, 0.72],
]);
const KING = lathe([
  [0, 0],
  [0.3, 0],
  [0.3, 0.06],
  [0.26, 0.1],
  [0.22, 0.14],
  [0.15, 0.2],
  [0.11, 0.45],
  [0.1, 0.7],
  [0.17, 0.74],
  [0.17, 0.78],
  [0.1, 0.8],
  [0.15, 0.95],
  [0.18, 1.02],
  [0.17, 1.06],
  [0.06, 1.08],
  [0, 1.08],
]);
const VASE = lathe([
  [0, 0],
  [0.22, 0],
  [0.3, 0.1],
  [0.36, 0.3],
  [0.34, 0.55],
  [0.2, 0.8],
  [0.13, 0.95],
  [0.15, 1.05],
  [0.13, 1.06],
  [0.1, 0.96],
  [0.16, 0.8],
  [0.3, 0.55],
  [0.32, 0.3],
  [0.26, 0.12],
  [0.0, 0.1],
]);

/** クリックすると、そこにピントを送る（試写室のスライドだけ） */
function onPick(e: ThreeEvent<MouseEvent>) {
  if (!focalState.play) return;
  e.stopPropagation();
  gsap.to(focus, {
    x: e.point.x,
    y: e.point.y,
    z: e.point.z,
    duration: 0.9,
    ease: "power3.inOut",
    overwrite: true,
  });
}

function StillLife() {
  const ivory = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#efe6d6",
        roughness: 0.28,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
      }),
    [],
  );
  const ebony = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#16130f",
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
    [],
  );
  const glaze = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#4f6f78",
        roughness: 0.18,
        clearcoat: 1,
        metalness: 0.1,
      }),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        roughness: 0,
        transmission: 1,
        thickness: 0.7,
        ior: 1.52,
      }),
    [],
  );
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b8a88c", roughness: 0.9 }), []);
  const cloth = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6b2d2a", roughness: 0.95 }), []);

  return (
    <group onClick={onPick}>
      <mesh geometry={PAWN} material={ivory} position={[0.5, 0, 0.6]} />
      <mesh geometry={PAWN} material={ebony} position={[1.15, 0, -0.2]} />
      <mesh geometry={PAWN} material={ivory} position={[-1.35, 0, 0.1]} scale={0.95} />
      <group position={[-0.3, 0, -0.8]}>
        <mesh geometry={KING} material={ebony} />
        <mesh material={ebony} position={[0, 1.17, 0]}>
          <boxGeometry args={[0.05, 0.2, 0.05]} />
        </mesh>
        <mesh material={ebony} position={[0, 1.19, 0]}>
          <boxGeometry args={[0.15, 0.05, 0.05]} />
        </mesh>
      </group>
      <mesh material={glass} position={[-0.9, 0.36, 1.6]}>
        <sphereGeometry args={[0.36, 64, 32]} />
      </mesh>
      <mesh geometry={VASE} material={glaze} position={[1.4, 0, -2.6]} scale={1.3} />
      {/* 積んだ本 */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={i === 1 ? cloth : paper} position={[2.1 + i * 0.04, 0.09 + i * 0.18, -5.4]} rotation-y={0.3 + i * 0.15}>
          <boxGeometry args={[1.1, 0.17, 0.8]} />
        </mesh>
      ))}
      <Candle position={[-1.7, 0, -4.4]} h={0.9} />
      <Candle position={[-1.15, 0, -5.1]} h={0.6} />
      <Candle position={[-2.3, 0, -6.2]} h={1.2} />
    </group>
  );
}

function Candle({ position, h }: { position: [number, number, number]; h: number }) {
  const flame = useRef<THREE.Mesh>(null!);
  const light = useRef<THREE.PointLight>(null!);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime + seed;
    const k = 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.08;
    flame.current.scale.set(1, k, 1);
    light.current.intensity = 1.6 * k;
  });
  return (
    <group position={position}>
      <mesh position-y={h / 2}>
        <cylinderGeometry args={[0.13, 0.14, h, 32]} />
        <meshStandardMaterial color="#f3ead8" roughness={0.6} />
      </mesh>
      <mesh ref={flame} position-y={h + 0.09}>
        <sphereGeometry args={[0.035, 16, 16]} />
        <meshBasicMaterial color={[6, 3.2, 1.2]} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position-y={h + 0.15} color="#ffb46b" distance={4} decay={2} />
    </group>
  );
}

/** 奥に吊るした電球の列。ピントを外すと、丸いボケになる */
function FairyLights() {
  const COUNT = 220;
  const setup = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh || mesh.userData.done) return;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    const palette = ["#ffcf8a", "#ffb36b", "#ffe2b8", "#ff9a8a", "#9fc6ff"];
    for (let i = 0; i < COUNT; i++) {
      const row = i % 4;
      const u = Math.floor(i / 4) / (COUNT / 4);
      const x = (u - 0.5) * 30;
      const z = -11 - row * 4.5 - Math.sin(u * 7 + row) * 1.2;
      // 両端で吊るした電線のたわみ
      const y = 3.6 + row * 0.5 - Math.sin(u * Math.PI * 3 + row) ** 2 * 1.4;
      m.makeTranslation(x, y, z);
      mesh.setMatrixAt(i, m);
      c.set(palette[(i * 7) % palette.length]).multiplyScalar(4 + (i % 3));
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.userData.done = true;
  };
  return (
    <instancedMesh ref={setup} args={[undefined, undefined, COUNT]}>
      <sphereGeometry args={[0.06, 12, 12]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Table() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-z={-4} onClick={onPick}>
        <planeGeometry args={[12, 16]} />
        <meshStandardMaterial color="#2a1c14" roughness={0.32} metalness={0.05} />
      </mesh>
      {/* テーブルの手前の縁 */}
      <mesh position={[0, -0.06, 4]}>
        <boxGeometry args={[12, 0.12, 0.05]} />
        <meshStandardMaterial color="#1e140e" roughness={0.4} />
      </mesh>
    </group>
  );
}

const tmp = new THREE.Vector3();

/** view と focus をカメラと被写界深度に反映し、ピント位置を画面座標にして HUD に渡す */
function Rig({ dof }: { dof: React.RefObject<DepthOfFieldEffect | null> }) {
  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    cam.position.set(view.camX, view.camY, view.camZ);
    // 手持ちの揺れ。ほんの少しだけ
    const t = state.clock.elapsedTime;
    cam.position.x += Math.sin(t * 0.6) * 0.015;
    cam.position.y += Math.sin(t * 0.8) * 0.01;
    cam.lookAt(view.lookX, view.lookY, view.lookZ);
    if (Math.abs(cam.fov - view.fov) > 0.01) {
      cam.fov = view.fov;
      cam.updateProjectionMatrix();
    }
    const d = dof.current;
    if (d) {
      d.target = focus;
      d.bokehScale = bokehScale(view.f);
      d.cocMaterial.focusRange = focusRange(view.f, view.fov);
    }
    focalState.distance = cam.position.distanceTo(focus);
    tmp.copy(focus).project(cam);
    focalState.screen.visible = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
    focalState.screen.x = (tmp.x * 0.5 + 0.5) * state.size.width;
    focalState.screen.y = (-tmp.y * 0.5 + 0.5) * state.size.height;
  });
  return null;
}

/** シャッター。EffectComposer（priority 1）が描いた直後に、同じフレームの中で canvas を写す */
function Shutter() {
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    const cb = focalState.shoot;
    if (!cb) return;
    focalState.shoot = null;
    const src = gl.domElement;
    const c = document.createElement("canvas");
    c.width = 720;
    c.height = Math.round((720 * src.height) / src.width);
    c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
    cb(c.toDataURL("image/jpeg", 0.85));
  }, 2);
  return null;
}

export default function Scene() {
  const dof = useRef<DepthOfFieldEffect>(null);
  return (
    <FixedCanvas camera={{ position: [0, 1.3, 5.4], fov: 38, near: 0.05, far: 80 }}>
      <color attach="background" args={["#0b0907"]} />
      <fog attach="fog" args={["#0b0907", 12, 34]} />
      <ambientLight intensity={0.12} />
      <spotLight position={[3, 6, 4]} angle={0.5} penumbra={0.8} intensity={60} color="#ffe6c8" />
      <spotLight position={[-5, 3, 2]} angle={0.6} penumbra={1} intensity={18} color="#9fc6ff" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.5} position={[0, 4, 3]} scale={[6, 1.2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.4} color="#ffcf9a" position={[-5, 1.5, 0]} scale={[2, 3, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="circle" intensity={1.2} color="#9fc6ff" position={[5, 2, -2]} scale={1.5} rotation-y={-Math.PI / 2} />
      </Environment>
      <Table />
      <StillLife />
      <FairyLights />
      <Rig dof={dof} />
      <EffectComposer multisampling={4}>
        <DepthOfField ref={dof} focusRange={0.5} bokehScale={4} resolutionScale={0.75} />
        <Bloom intensity={0.9} luminanceThreshold={0.85} mipmapBlur />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
      <Shutter />
    </FixedCanvas>
  );
}
