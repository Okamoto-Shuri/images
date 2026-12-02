"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Physics, RigidBody, CuboidCollider, type RapierRigidBody, type CollisionEnterPayload } from "@react-three/rapier";
import { Text3D } from "@react-three/drei";
import FixedCanvas from "@/components/FixedCanvas";
import { tsumikiState, type Block, type Shape } from "./state";

// 物理ワールドにいる全ての剛体。ゆらす・持ち上げる・高さを測るときに参照する
const bodies = new Map<string, RapierRigidBody>();

/* ---------- 形と素材 ---------- */

const roof = new THREE.CylinderGeometry(0.62, 0.62, 0.9, 3);
roof.rotateX(-Math.PI / 2); // 三角柱を横に寝かせ、頂点を上に向ける
const GEOS: Record<Shape, THREE.BufferGeometry> = {
  cube: new THREE.BoxGeometry(0.9, 0.9, 0.9),
  plank: new THREE.BoxGeometry(2.2, 0.42, 0.7),
  pillar: new THREE.CylinderGeometry(0.3, 0.3, 1.5, 24),
  roof,
  ball: new THREE.SphereGeometry(0.46, 32, 20),
};
const COLLIDER = {
  cube: "cuboid",
  plank: "cuboid",
  pillar: "hull",
  roof: "hull",
  ball: "ball",
} as const;
// 積み木の上端（中心からの高さ）。高さの計測に使う
const HALF: Record<Shape, number> = {
  cube: 0.45,
  plank: 0.21,
  pillar: 0.75,
  roof: 0.45,
  ball: 0.46,
};

/** 木目のテクスチャ。色を掛け合わせるので、明るいグレーで描く */
function makeGrain() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f2f2f2";
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const w = Math.sin(y * 0.19 + Math.sin(y * 0.03) * 4) * 0.5 + 0.5;
    g.fillStyle = `rgba(120,90,60,${0.05 + w * 0.12})`;
    g.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(110,80,50,${0.05 + Math.random() * 0.1})`;
    g.lineWidth = 0.5 + Math.random();
    g.beginPath();
    const y0 = Math.random() * 256;
    g.moveTo(0, y0);
    for (let x = 0; x <= 256; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.03 + i) * 6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let grain: THREE.Texture | null = null;
const mats = new Map<string, THREE.MeshStandardMaterial>();
function woodMat(color: string) {
  grain ??= makeGrain();
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      map: grain,
      roughness: 0.62,
      metalness: 0,
    });
    mats.set(color, m);
  }
  return m;
}

/* ---------- 木の音（WebAudio。短いノイズを帯域フィルタに通す） ---------- */

let actx: AudioContext | null = null;
let lastKnock = 0;
function knock(payload: CollisionEnterPayload) {
  if (!tsumikiState.sound) return;
  const v = payload.target.rigidBody?.linvel();
  if (!v) return;
  const speed = Math.hypot(v.x, v.y, v.z);
  const now = performance.now();
  if (speed < 1.2 || now - lastKnock < 45) return;
  lastKnock = now;
  actx ??= new AudioContext();
  const len = Math.floor(actx.sampleRate * 0.06);
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  const src = actx.createBufferSource();
  src.buffer = buf;
  const bp = actx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 900 + Math.random() * 900;
  bp.Q.value = 6;
  const gain = actx.createGain();
  gain.gain.value = Math.min(1, speed / 9) * 1.6;
  src.connect(bp).connect(gain).connect(actx.destination);
  src.start();
}

/* ---------- つかんで投げる ---------- */

const drag = {
  body: null as RapierRigidBody | null,
  plane: new THREE.Plane(),
  offset: new THREE.Vector3(),
  hit: new THREE.Vector3(),
};

function useGrab(ref: React.RefObject<RapierRigidBody | null>) {
  const camera = useThree((s) => s.camera);
  return (e: ThreeEvent<PointerEvent>) => {
    // 上に重なる操作パネルのクリックは、後ろの積み木に届かせない
    if ((e.nativeEvent.target as HTMLElement).closest?.("[data-ui]")) return;
    const body = ref.current;
    if (!body) return;
    e.stopPropagation();
    // 視線に垂直な面の上で動かす。上下に動かすと持ち上がる
    const n = camera.getWorldDirection(new THREE.Vector3()).negate();
    drag.plane.setFromNormalAndCoplanarPoint(n, e.point);
    const p = body.translation();
    drag.offset.set(p.x - e.point.x, p.y - e.point.y, p.z - e.point.z);
    drag.body = body;
    body.wakeUp();
    document.body.style.cursor = "grabbing";
  };
}

function Dragger() {
  useEffect(() => {
    const up = () => {
      drag.body = null;
      document.body.style.cursor = "";
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.body.style.cursor = "";
    };
  }, []);

  useFrame((state) => {
    const b = drag.body;
    if (!b) return;
    state.raycaster.setFromCamera(state.pointer, state.camera);
    if (!state.raycaster.ray.intersectPlane(drag.plane, drag.hit)) return;
    drag.hit.add(drag.offset);
    drag.hit.y = Math.max(0.5, drag.hit.y);
    const p = b.translation();
    // 目標点へばねで引き寄せる。手を離すと、この速度のまま飛んでいく
    const k = 14;
    const v = new THREE.Vector3((drag.hit.x - p.x) * k, (drag.hit.y - p.y) * k, (drag.hit.z - p.z) * k).clampLength(0, 22);
    b.setLinvel(v, true);
    const w = b.angvel();
    b.setAngvel({ x: w.x * 0.85, y: w.y * 0.85, z: w.z * 0.85 }, true);
  });
  return null;
}

/* ---------- 物体 ---------- */

function useRegister(id: string, ref: React.RefObject<RapierRigidBody | null>) {
  useEffect(() => {
    const b = ref.current;
    if (b) bodies.set(id, b);
    return () => {
      bodies.delete(id);
      if (drag.body === b) drag.body = null;
    };
  }, [id, ref]);
}

function Piece({ block }: { block: Block }) {
  const ref = useRef<RapierRigidBody>(null);
  useRegister(`b${block.id}`, ref);
  const grab = useGrab(ref);
  const [pos, rot] = useMemo(
    () => [[block.x, block.y ?? 8 + Math.random() * 5, block.z] as const, [Math.random() * 3, Math.random() * 3, Math.random() * 3] as const],
    [block],
  );
  return (
    <RigidBody
      ref={ref}
      colliders={COLLIDER[block.shape]}
      position={[...pos]}
      rotation={[...rot]}
      restitution={block.shape === "ball" ? 0.45 : 0.12}
      friction={0.9}
      userData={{ shape: block.shape }}
      onCollisionEnter={knock}
    >
      <mesh geometry={GEOS[block.shape]} material={woodMat(block.color)} castShadow receiveShadow onPointerDown={grab} />
    </RigidBody>
  );
}

const WORD = "TSUMIKI";
const LETTER_COLORS = ["#e4572e", "#f2b705", "#2e6fdb", "#3a9d5d", "#e2c79b", "#e4572e", "#2e6fdb"];

function Letter({ ch, i }: { ch: string; i: number }) {
  const ref = useRef<RapierRigidBody>(null);
  useRegister(`l${i}`, ref);
  const grab = useGrab(ref);
  return (
    <RigidBody
      ref={ref}
      colliders="hull"
      position={[(i - 3) * 1.25 - 0.45, 4 + i * 1.1, -0.6]}
      rotation={[0, 0, (i % 2 ? 1 : -1) * 0.12]}
      restitution={0.2}
      friction={0.8}
      userData={{ shape: "letter" }}
      onCollisionEnter={knock}
    >
      <Text3D
        font="/fonts/helvetiker_bold.typeface.json"
        size={1.15}
        height={0.55}
        curveSegments={6}
        bevelEnabled
        bevelSize={0.035}
        bevelThickness={0.035}
        bevelSegments={3}
        material={woodMat(LETTER_COLORS[i])}
        castShadow
        receiveShadow
        onPointerDown={grab}
      >
        {ch}
      </Text3D>
    </RigidBody>
  );
}

/** 床。耐震テストのときだけ、左右（と少し前後）にゆれる */
function Floor() {
  const ref = useRef<RapierRigidBody>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    const b = ref.current;
    if (!b) return;
    const a = tsumikiState.shake;
    t.current = a > 0 ? t.current + Math.min(dt, 0.05) : 0;
    const x = a * Math.sin(t.current * Math.PI * 2 * 2.2);
    const z = a * 0.4 * Math.sin(t.current * Math.PI * 2 * 1.6 + 1);
    tsumikiState.floorX = x;
    b.setNextKinematicTranslation({ x, y: 0, z });
    // 眠っている剛体は、床が動いても起きないことがある
    if (a > 0) bodies.forEach((o) => o.wakeUp());
  });
  return (
    <RigidBody ref={ref} type="kinematicPosition" friction={1}>
      <CuboidCollider args={[30, 0.5, 30]} position={[0, -0.5, 0]} />
    </RigidBody>
  );
}

/** 床と、画面の端に置く見えない壁。壁の位置は画面の幅に合わせる */
function Bounds() {
  const { viewport, camera } = useThree();
  const halfW = Math.min(7.5, viewport.getCurrentViewport(camera, new THREE.Vector3(0, 0, 0)).width / 2 - 0.4);
  return (
    <>
      <Floor />
      <RigidBody type="fixed" friction={1}>
        <CuboidCollider args={[0.5, 30, 10]} position={[-halfW - 0.5, 30, 0]} />
        <CuboidCollider args={[0.5, 30, 10]} position={[halfW + 0.5, 30, 0]} />
        <CuboidCollider args={[30, 30, 0.5]} position={[0, 30, -3.6]} />
        <CuboidCollider args={[30, 30, 0.5]} position={[0, 30, 3.6]} />
        <CuboidCollider args={[30, 0.5, 30]} position={[0, 24, 0]} />
      </RigidBody>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <shadowMaterial opacity={0.18} />
      </mesh>
    </>
  );
}

/** ゆらす：全部の積み木を上に弾く。無重力のときはゆっくり漂わせる */
function Quake({ n, zeroG }: { n: number; zeroG: boolean }) {
  useEffect(() => {
    if (n === 0) return;
    bodies.forEach((b) => {
      const m = b.mass();
      b.applyImpulse(
        {
          x: (Math.random() - 0.5) * 3 * m,
          y: (2.5 + Math.random() * 3) * m,
          z: (Math.random() - 0.5) * 1.5 * m,
        },
        true,
      );
      b.applyTorqueImpulse(
        {
          x: (Math.random() - 0.5) * 0.4 * m,
          y: (Math.random() - 0.5) * 0.4 * m,
          z: (Math.random() - 0.5) * 0.4 * m,
        },
        true,
      );
    });
  }, [n]);
  useEffect(() => {
    if (!zeroG) return;
    bodies.forEach((b) => {
      const m = b.mass();
      b.applyImpulse(
        {
          x: (Math.random() - 0.5) * 0.6 * m,
          y: (0.6 + Math.random()) * m,
          z: (Math.random() - 0.5) * 0.4 * m,
        },
        true,
      );
      b.applyTorqueImpulse(
        {
          x: (Math.random() - 0.5) * 0.08 * m,
          y: (Math.random() - 0.5) * 0.08 * m,
          z: 0,
        },
        true,
      );
    });
  }, [zeroG]);
  return null;
}

// 剛体ごとの「止まっている時間」。落とした瞬間（速度0）を積み上がったと数えないために使う
const still = new WeakMap<RapierRigidBody, number>();
// 一度でも動いた剛体。物理が走り出す前の、空中に置かれたままの状態を除く
const moved = new WeakSet<RapierRigidBody>();

/** 0.6秒以上止まっている積み木のうち、いちばん高い上端を測る */
function HeightMeter() {
  useFrame((_, dt) => {
    let top = 0;
    bodies.forEach((b) => {
      const v = b.linvel();
      const moving = b === drag.body || Math.hypot(v.x, v.y, v.z) > 0.25;
      if (moving) moved.add(b);
      const t = moving ? 0 : (still.get(b) ?? 0) + Math.min(dt, 0.05);
      still.set(b, t);
      if (t < 0.6 || !moved.has(b)) return;
      const shape = (b.userData as { shape?: Shape | "letter" })?.shape;
      const half = shape && shape !== "letter" ? HALF[shape] : 0.6;
      top = Math.max(top, b.translation().y + half);
    });
    tsumikiState.height = top;
  });
  return null;
}

/** 縦長の画面では引きで撮る */
function Rig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    const dist = aspect < 1 ? 13 + (1 - aspect) * 12 : 13;
    camera.position.set(0, dist * 0.5, dist);
    camera.lookAt(0, 1.4, 0);
  }, [camera, size]);
  return null;
}

type Props = {
  blocks: Block[];
  zeroG: boolean;
  quake: number;
  resetKey: number;
};

export default function Scene({ blocks, zeroG, quake, resetKey }: Props) {
  return (
    <FixedCanvas shadows="percentage" camera={{ position: [0, 6.5, 13], fov: 38 }} gl={{ antialias: true }}>
      <color attach="background" args={["#f3ead9"]} />
      <hemisphereLight args={["#fff6e8", "#d9c6a8", 1.4]} />
      <directionalLight
        position={[5, 12, 7]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0004}
      />
      <Rig />
      <Suspense fallback={null}>
        <Physics key={resetKey} gravity={zeroG ? [0, 0, 0] : [0, -9.81, 0]}>
          <Bounds />
          {WORD.split("").map((ch, i) => (
            <Letter key={i} ch={ch} i={i} />
          ))}
          {blocks.map((b) => (
            <Piece key={b.id} block={b} />
          ))}
          <Quake n={quake} zeroG={zeroG} />
        </Physics>
      </Suspense>
      <Dragger />
      <HeightMeter />
    </FixedCanvas>
  );
}
