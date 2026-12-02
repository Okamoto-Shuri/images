"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { DESTS, minatoState } from "./state";

const BG = "#0e1621";
const COLS = 4;
const ROWS = 6;
const LAYERS = 3;
const BOX = new THREE.Vector3(1.3, 0.3, 0.3);
const PALETTE = ["#ff8a1f", "#2bb3c0", "#e8e4dc", "#c2452d", "#4a5a70", "#ff8a1f"];

/** コンテナの側面の波板。縦の縞を描いて、色はインスタンスごとに乗せる */
function corrugation() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(x, 0, 3, 64);
  }
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.lineWidth = 4;
  g.strokeRect(0, 0, 256, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const dummy = new THREE.Object3D();

function Yard() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const tex = useMemo(corrugation, []);
  const slots = useMemo(() => {
    const out: { pos: THREE.Vector3; order: number; color: THREE.Color }[] = [];
    let k = 0;
    for (let y = 0; y < LAYERS; y++)
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          // 上の段ほど少し数を減らし、でこぼこした積み方にする
          if (y === 2 && (r + c) % 3 === 0) continue;
          out.push({
            pos: new THREE.Vector3((c - (COLS - 1) / 2) * (BOX.x + 0.12), BOX.y / 2 + y * BOX.y, (r - (ROWS - 1) / 2) * (BOX.z + 0.08)),
            order: k++,
            color: new THREE.Color(PALETTE[(r * 7 + c * 3 + y * 5) % PALETTE.length]),
          });
        }
    return out;
  }, []);
  const ys = useRef(slots.map(() => 10));

  useFrame((_, dt) => {
    const n = slots.length;
    slots.forEach((s, i) => {
      // 積み上げる順番がきたコンテナから、クレーンで下ろすように落ちてくる
      const landed = minatoState.stack * (n + 4) > s.order;
      const target = landed ? s.pos.y : s.pos.y + 9;
      ys.current[i] = THREE.MathUtils.damp(ys.current[i], target, landed ? 5 : 3, dt);
      dummy.position.set(s.pos.x, ys.current[i], s.pos.z);
      dummy.scale.copy(BOX);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, s.color);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, slots.length]} frustumCulled={false}>
      <boxGeometry />
      <meshStandardMaterial map={tex} roughness={0.6} metalness={0.2} />
    </instancedMesh>
  );
}

/** 地面の点の格子。港から遠いほど暗くなる */
function Dots() {
  const geo = useMemo(() => {
    const pts: number[] = [];
    const cols: number[] = [];
    const c = new THREE.Color();
    for (let x = -20; x <= 12; x += 0.5)
      for (let z = -14; z <= 12; z += 0.5) {
        // 大まかな「陸」の形。いくつかの楕円の中だけに点を置く
        const land = Math.hypot((x - 3) / 5, (z + 6) / 6) < 1 || Math.hypot((x + 5) / 11, (z - 3) / 3.2) < 1 || Math.hypot((x + 13) / 3.5, (z - 7) / 2.5) < 1;
        if (!land) continue;
        pts.push(x, 0, z);
        const d = Math.hypot(x, z);
        c.set("#2bb3c0").multiplyScalar(0.25 + 0.55 * Math.exp(-d / 10));
        cols.push(c.r, c.g, c.b);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    return g;
  }, []);
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.06} vertexColors sizeAttenuation toneMapped={false} />
    </points>
  );
}

function Routes() {
  const arcs = useMemo(
    () =>
      DESTS.map((d) => {
        const end = new THREE.Vector3(d.x, 0, d.z);
        const mid = end
          .clone()
          .multiplyScalar(0.5)
          .setY(1.2 + end.length() * 0.28);
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 1, 0), mid, end);
        return { curve, geo: new THREE.TubeGeometry(curve, 90, 0.035, 6), end };
      }),
    []
  );
  const runners = useRef<(THREE.Mesh | null)[]>([]);
  const pins = useRef<(THREE.Mesh | null)[]>([]);
  const shown = useRef(0);

  useFrame((state, dt) => {
    shown.current = THREE.MathUtils.damp(shown.current, minatoState.routes, 2.5, dt);
    const t = state.clock.elapsedTime;
    arcs.forEach((a, i) => {
      // 近い配送先から順に、ルートが伸びていく
      const p = THREE.MathUtils.clamp(shown.current * 1.6 - i * 0.12, 0, 1);
      a.geo.setDrawRange(0, Math.floor((a.geo.index!.count * p) / 6) * 6);
      const r = runners.current[i];
      if (r) {
        r.visible = p >= 1;
        r.position.copy(a.curve.getPointAt((t * 0.35 + i * 0.17) % 1));
      }
      const pin = pins.current[i];
      if (pin) {
        const s = p >= 1 ? 1 + ((t * 0.8 + i * 0.3) % 1) * 2 : 0.001;
        pin.scale.setScalar(s);
        (pin.material as THREE.MeshBasicMaterial).opacity = p >= 1 ? 0.8 * (1 - (s - 1) / 2) : 0;
      }
    });
  });

  return (
    <>
      {arcs.map((a, i) => (
        <group key={i}>
          <mesh geometry={a.geo}>
            <meshBasicMaterial color="#ff8a1f" toneMapped={false} />
          </mesh>
          <mesh
            ref={(el) => {
              runners.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.09, 12, 10]} />
            <meshBasicMaterial color="#ffd29a" toneMapped={false} />
          </mesh>
          <mesh
            ref={(el) => {
              pins.current[i] = el;
            }}
            position={[a.end.x, 0.02, a.end.z]}
            rotation-x={-Math.PI / 2}
          >
            <ringGeometry args={[0.18, 0.24, 32]} />
            <meshBasicMaterial color="#2bb3c0" transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Port() {
  const group = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    const r = minatoState.routes;
    const narrow = Math.min(1, state.viewport.width / 11);
    // ルートが伸びるにつれて引きで見せ、港を地図の中へ置く
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, THREE.MathUtils.lerp(2.6, 3.8, r) * narrow, 2, dt);
    group.current.position.z = THREE.MathUtils.damp(group.current.position.z, THREE.MathUtils.lerp(0, -3, r), 2, dt);
    group.current.scale.setScalar(THREE.MathUtils.damp(group.current.scale.x, THREE.MathUtils.lerp(1, 0.55, r), 2, dt));
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, -0.5 + state.pointer.x * 0.25 + r * 0.35, 2, dt);
  });
  return (
    <group ref={group} position={[2.6, -1, 0]}>
      <Dots />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <planeGeometry args={[7.2, 3.6]} />
        <meshStandardMaterial color="#1a2433" roughness={0.9} />
      </mesh>
      <Yard />
      <Routes />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 6.5, 11], fov: 42 }} onCreated={({ camera }) => camera.lookAt(0, -0.5, 0)} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 14, 34]} />
      <hemisphereLight args={["#bcd6ff", "#0e1621", 1.1]} />
      <directionalLight position={[6, 10, 4]} intensity={1.8} color="#ffe6c8" />
      <Port />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.5} />
      </EffectComposer>
    </FixedCanvas>
  );
}
