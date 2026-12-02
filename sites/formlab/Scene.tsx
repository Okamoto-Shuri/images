"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { EXERCISES, formState, type Angles } from "./state";
import { J, makeRig, measure, solve, type JointName } from "./rig";

const BG = "#0a0a0a";
const LIME = "#c6ff3d";
// 種目を切り替えたとき、前の姿勢から移る秒数（立ち姿勢から床の種目へ移るときも、骨格がつながったまま動く）
const SWITCH = 0.7;

const BONES: [JointName, JointName][] = [
  ["ankleL", "kneeL"],
  ["kneeL", "hipL"],
  ["ankleR", "kneeR"],
  ["kneeR", "hipR"],
  ["hipL", "hipR"],
  ["pelvis", "chest"],
  ["shoulderL", "shoulderR"],
  ["shoulderL", "elbowL"],
  ["elbowL", "wristL"],
  ["shoulderR", "elbowR"],
  ["elbowR", "wristR"],
  ["chest", "head"],
];
const KEYS = ["knee", "hip", "elbow", "shoulder"] as const;

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const fresh = () => ({ lo: { knee: 180, hip: 180, elbow: 180, shoulder: 180 } as Angles, hi: { knee: 0, hip: 0, elbow: 0, shoulder: 0 } as Angles });

function Figure() {
  const group = useRef<THREE.Group>(null!);
  const bones = useRef<(THREE.Mesh | null)[]>([]);
  const joints = useRef<(THREE.Mesh | null)[]>([]);
  const kneeMark = useRef<THREE.Mesh>(null!);
  const pos = useMemo(makeRig, []);
  const from = useMemo(makeRig, []);
  const clock = useRef({ t: 0, cycle: 0, ex: formState.exercise, mix: 1, rep: fresh() });
  const bone = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 6, 4, true), []);
  const wire = useMemo(() => new THREE.MeshBasicMaterial({ color: LIME, wireframe: true, toneMapped: false }), []);

  useFrame((state, dt) => {
    const c = clock.current;
    const ex = EXERCISES[formState.exercise];
    if (c.ex !== formState.exercise) {
      c.ex = formState.exercise;
      c.t = 0;
      c.cycle = 0;
      c.mix = 0;
      c.rep = fresh();
      formState.reps = 0;
      J.forEach((n) => from[n].copy(pos[n]));
    }
    c.t += dt;
    // 0 → 1 → 0 と往復する、動作の中の位置
    const manual = formState.manual >= 0;
    const p = manual ? formState.manual : (1 - Math.cos((c.t / ex.tempo) * Math.PI * 2)) / 2;
    const cycle = Math.floor(c.t / ex.tempo);
    if (manual) c.cycle = cycle;
    if (!manual && cycle !== c.cycle) {
      c.cycle = cycle;
      formState.reps++;
      formState.lo = c.rep.lo;
      formState.hi = c.rep.hi;
      c.rep = fresh();
    }

    solve(ex.pose(p), pos);
    if (c.mix < 1) {
      c.mix = Math.min(1, c.mix + dt / SWITCH);
      const e = THREE.MathUtils.smoothstep(c.mix, 0, 1);
      J.forEach((n) => pos[n].lerp(from[n], 1 - e));
    }

    BONES.forEach(([a, bb], i) => {
      const m = bones.current[i];
      if (!m) return;
      const A = pos[a];
      const B = pos[bb];
      const len = A.distanceTo(B);
      m.position.addVectors(A, B).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, tmp.subVectors(B, A).normalize());
      const r = a === "pelvis" ? 0.09 : a.startsWith("shoulder") && bb.startsWith("shoulder") ? 0.04 : 0.045;
      m.scale.set(r, len, r);
    });
    J.forEach((n, i) => joints.current[i]?.position.copy(pos[n]));

    const ang = formState.angles;
    measure(pos, ang);
    for (const k of KEYS) {
      c.rep.lo[k] = Math.min(c.rep.lo[k], ang[k]);
      c.rep.hi[k] = Math.max(c.rep.hi[k], ang[k]);
    }
    kneeMark.current.position.copy(pos.kneeR);
    kneeMark.current.scale.setScalar(1 + (1 - ang.knee / 180) * 1.5);

    const narrow = Math.min(1, state.viewport.width / 11);
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 1.3 * narrow, 2, dt);
    group.current.scale.setScalar(0.7 + 0.3 * narrow);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, (ex.yaw ?? -1.15) + state.pointer.x * 0.35, 2, dt);
  });

  return (
    <group ref={group} position={[1.3, 0, 0]}>
      {BONES.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            bones.current[i] = el;
          }}
          geometry={bone}
          material={wire}
        />
      ))}
      {J.map((n, i) => (
        <mesh
          key={n}
          ref={(el) => {
            joints.current[i] = el;
          }}
        >
          <sphereGeometry args={[n === "head" ? 0.11 : 0.035, n === "head" ? 12 : 10, n === "head" ? 10 : 8]} />
          {n === "head" ? <meshBasicMaterial color={LIME} wireframe toneMapped={false} /> : <meshBasicMaterial color="#ffffff" toneMapped={false} />}
        </mesh>
      ))}
      <mesh ref={kneeMark} rotation-y={Math.PI / 2}>
        <ringGeometry args={[0.07, 0.085, 32]} />
        <meshBasicMaterial color={LIME} transparent opacity={0.8} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <gridHelper args={[6, 24, "#2b3a10", "#1a1f10"]} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
        <ringGeometry args={[0.55, 0.57, 64]} />
        <meshBasicMaterial color={LIME} transparent opacity={0.5} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 1.5, 4.4], fov: 40 }} onCreated={({ camera }) => camera.lookAt(0, 0.85, 0)} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 4, 9]} />
      <Figure />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.3} />
      </EffectComposer>
    </FixedCanvas>
  );
}
