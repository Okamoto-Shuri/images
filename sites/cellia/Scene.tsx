"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, N8AO } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { helixState } from "./state";

const BG = "#eef6f4";
// B型DNA の実寸（1Å = 0.1）に合わせる。1回転 10.5 塩基対、1段 3.4Å
const PAIRS = 32;
const RISE = 0.34;
const TWIST = (Math.PI * 2) / 10.5;
// 同じ段の2本の鎖は真向かいではなく約130°ずれる。これで主溝と副溝ができる
const GAP = 2.3;
// 糖と塩基のつなぎ目（C1'）の半径と、リン酸の半径
const R_C1 = 0.59;
const R_P = 0.92;
// 塩基の色（A-T / G-C を色で見分ける）と、鎖ごとの骨格の色 [リン, 酸素, 糖]
const BASE_COLOR = { A: "#ff8a7a", T: "#ffb89e", G: "#5f9ff0", C: "#a8c8ff" } as const;
const BACKBONE = [
  ["#0b8a7c", "#35bfa9", "#8fdccf"],
  ["#10788c", "#46aec6", "#9dd6e3"],
];

type Base = keyof typeof BASE_COLOR;
const PARTNER: Record<Base, Base> = { A: "T", T: "A", G: "C", C: "G" };

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Atom = [u: number, v: number, radius: number, shade: number];

/** 塩基の原子を、C1' からの距離 u（相手の鎖へ向かう向き）と横ずれ v の平面座標で返す */
function baseAtoms(b: Base) {
  const out: Atom[] = [];
  const ring = (cu: number, r: number, n: number, a0: number, skip: number[] = []) => {
    for (let k = 0; k < n; k++) {
      if (skip.includes(k)) continue;
      const a = a0 + (k * Math.PI * 2) / n;
      out.push([cu + Math.cos(a) * r, Math.sin(a) * r, 0.115, k % 2 ? 0.08 : -0.06]);
    }
  };
  if (b === "A" || b === "G") {
    // プリン：五員環に六員環がくっついた形
    const c5 = 0.147 + 0.119;
    ring(c5, 0.119, 5, Math.PI);
    const c6 = c5 + 0.096 + 0.121;
    ring(c6, 0.14, 6, Math.PI / 6, [2, 3]);
    out.push([c6 + 0.26, 0.05, 0.12, 0.15], [c6 + 0.1, -0.24, 0.12, 0.15]);
  } else {
    // ピリミジン：六員環ひとつ
    const c = 0.147 + 0.14;
    ring(c, 0.14, 6, Math.PI);
    out.push([c - 0.1, -0.24, 0.12, 0.15], [c + 0.26, 0.04, 0.12, 0.15]);
  }
  return out;
}

const Y = new THREE.Vector3(0, 1, 0);
const cyl = (r: number, th: number, y: number) => new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r);

/** 原子ひとつずつの位置を、二重らせん / ほどけた姿 / 細胞の群れ の3通り作る */
function buildShapes() {
  const helix: number[] = [];
  const open: number[] = [];
  const size: number[] = [];
  const col: number[] = [];
  const rand = mulberry(7);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  const alignQ = new THREE.Quaternion();
  const backQ = new THREE.Quaternion();

  const seq: Base[] = [];
  for (let p = 0; p < PAIRS; p++) seq.push((["A", "T", "G", "C"] as const)[Math.floor(rand() * 4)]);

  let ang0 = 0;
  for (let p = 0; p < PAIRS; p++) {
    const y = (p - (PAIRS - 1) / 2) * RISE;
    const th = [p * TWIST, p * TWIST + GAP];
    const c1 = th.map((t) => cyl(R_C1, t, y));
    const mid = c1[0].clone().add(c1[1]).multiplyScalar(0.5);
    const chord = c1[1].clone().sub(c1[0]).normalize();
    // Y軸まわりに angle 回すと X 軸が chord に重なる。段ごとに TWIST ずつ減るので、折り返さずに求める
    if (p === 0) ang0 = Math.atan2(-chord.z, chord.x);
    const angHelix = ang0 - p * TWIST;
    // ほどけた姿：下は二重らせんのまま、上に行くほど2本に分かれてねじれも戻る（複製フォーク）
    const w = THREE.MathUtils.smoothstep(y, -2.5, 2.5);
    const sep = w * 1.7;
    const angOpen = ang0 - p * TWIST * 0.12;
    alignQ.setFromAxisAngle(Y, -angHelix);
    backQ.setFromAxisAngle(Y, THREE.MathUtils.lerp(angHelix, angOpen, w));

    for (let s = 0; s < 2; s++) {
      const base = s === 0 ? seq[p] : PARTNER[seq[p]];
      const dir = s === 0 ? 1 : -1; // 2本の鎖は逆向き
      const t0 = th[s];
      const radial = cyl(1, t0, 0);
      const tangent = new THREE.Vector3(-Math.sin(t0), 0, Math.cos(t0));
      const u = s === 0 ? chord : chord.clone().negate();
      const side = new THREE.Vector3().crossVectors(Y, u);

      const atoms: { p: THREE.Vector3; r: number; color: string; shade: number }[] = [];
      for (const [au, av, r, shade] of baseAtoms(base)) {
        atoms.push({ p: c1[s].clone().addScaledVector(u, au).addScaledVector(side, av), r, color: BASE_COLOR[base], shade });
      }
      // 糖（デオキシリボース）：C1' の少し外側に五員環
      const sc = cyl(0.74, t0 - dir * 0.1, y + dir * 0.05);
      const e2 = radial.clone().multiplyScalar(0.6).addScaledVector(Y, 0.8).normalize();
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        const p5 = sc.clone().addScaledVector(tangent, Math.cos(a) * 0.12).addScaledVector(e2, Math.sin(a) * 0.12);
        atoms.push({ p: p5, r: 0.125, color: BACKBONE[s][2], shade: k === 4 ? 0.1 : 0 });
      }
      // リン酸：次の塩基との間、いちばん外側。糖との間に C5' をはさむ
      const tp = t0 + dir * TWIST * 0.5;
      const pp = cyl(R_P, tp, y + dir * RISE * 0.5);
      const pr = cyl(1, tp, 0);
      atoms.push({ p: sc.clone().lerp(pp, 0.5).addScaledVector(radial, 0.04), r: 0.125, color: BACKBONE[s][2], shade: -0.05 });
      atoms.push({ p: pp, r: 0.165, color: BACKBONE[s][0], shade: 0 });
      atoms.push({ p: pp.clone().addScaledVector(pr, 0.13).addScaledVector(Y, 0.1), r: 0.13, color: BACKBONE[s][1], shade: 0 });
      atoms.push({ p: pp.clone().addScaledVector(pr, 0.11).addScaledVector(Y, -0.11), r: 0.13, color: BACKBONE[s][1], shade: 0.05 });

      for (const a of atoms) {
        helix.push(a.p.x, a.p.y, a.p.z);
        // 段ごとの座標系（塩基対が X 軸に沿う）に移し、鎖を左右に離してから、ねじれを弱めて戻す
        v.copy(a.p).sub(mid).setY(0).applyQuaternion(alignQ);
        v.x += dir * -sep * 0.5;
        v.applyQuaternion(backQ);
        v.x += mid.x * (1 - w);
        v.z += mid.z * (1 - w);
        open.push(v.x, a.p.y * 0.95, v.z);
        size.push(a.r);
        c.set(a.color).offsetHSL(0, 0, a.shade * 0.5 + (rand() - 0.5) * 0.04);
        col.push(c.r, c.g, c.b);
      }
    }
  }

  const n = size.length;
  const cells = new Float32Array(n * 3);
  const cellScale = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // 細胞の群れ：楕円体の中にばらまき、大きさもばらつかせる
    const u = rand() * Math.PI * 2;
    const vv = Math.acos(2 * rand() - 1);
    const r = Math.cbrt(rand()) * 3.4;
    cells.set([Math.sin(vv) * Math.cos(u) * r * 1.2, Math.cos(vv) * r * 0.9, Math.sin(vv) * Math.sin(u) * r], i * 3);
    // 原子の数だけ粒があるので、大半は小さく、ときどき大きい細胞が混じる程度にする
    cellScale[i] = 0.025 + Math.pow(rand(), 5) * 0.28;
  }
  const atomScale = new Float32Array(size);
  return {
    n,
    pos: [new Float32Array(helix), new Float32Array(open), cells],
    scale: [atomScale, atomScale, cellScale],
    colors: new Float32Array(col),
  };
}

/** 0〜1。心拍の立ち上がりで鋭く1になり、すぐ戻る（小さな2つ目の山つき）。phase は拍の数（小数部が1拍の中の位置） */
function heartbeat(phase: number) {
  const x = phase % 1;
  return Math.exp(-(((x - 0.05) / 0.035) ** 2)) + 0.4 * Math.exp(-(((x - 0.2) / 0.05) ** 2));
}

const dummy = new THREE.Object3D();

function Helix() {
  const outer = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const morph = useRef(0);
  const phase = useRef(0);
  const { n: N, pos, scale, colors } = useMemo(buildShapes, []);

  useEffect(() => {
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) mesh.current.setColorAt(i, c.fromArray(colors, i * 3));
    mesh.current.instanceColor!.needsUpdate = true;
  }, [colors, N]);

  useFrame((state, dt) => {
    morph.current = THREE.MathUtils.damp(morph.current, helixState.morph, 2.5, dt);
    const f = THREE.MathUtils.clamp(morph.current, 0, 2);
    const k = Math.min(Math.floor(f), 1);
    const t = THREE.MathUtils.smootherstep(f - k, 0, 1);
    const A = pos[k];
    const B = pos[k + 1];
    const SA = scale[k];
    const SB = scale[k + 1];
    const time = state.clock.elapsedTime;
    const cells = THREE.MathUtils.clamp(f - 1, 0, 1);
    // 拍の位置を bpm で進める（速さが変わっても拍が飛ばないよう、時刻からではなく足していく）
    phase.current += (dt * helixState.bpm) / 60;
    helixState.kick = THREE.MathUtils.damp(helixState.kick, 0, 5, dt);
    const beat = heartbeat(phase.current) + helixState.kick;
    // 細胞になるほど、ゆらゆら漂う。らせんのうちは熱ゆらぎ程度に原子がふるえる
    const drift = 0.006 + cells * 0.18;

    for (let i = 0; i < N; i++) {
      const o = i * 3;
      dummy.position.set(
        A[o] + (B[o] - A[o]) * t + Math.sin(time * 0.6 + i) * drift,
        A[o + 1] + (B[o + 1] - A[o + 1]) * t + Math.cos(time * 0.5 + i * 1.3) * drift,
        A[o + 2] + (B[o + 2] - A[o + 2]) * t,
      );
      dummy.scale.setScalar((SA[i] + (SB[i] - SA[i]) * t) * (1 + beat * (0.02 + cells * 0.15) + helixState.kick * 0.06));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;

    // らせんは右→左→右とカードの反対側へ。狭い画面では中央寄りにする
    const side = [2.3, -2.3, 2.1];
    const narrow = Math.min(1, state.viewport.width / 11);
    const targetX = THREE.MathUtils.lerp(side[k], side[k + 1], t) * narrow;
    outer.current.position.x = THREE.MathUtils.damp(outer.current.position.x, targetX, 2, dt);
    outer.current.rotation.x = THREE.MathUtils.damp(outer.current.rotation.x, -state.pointer.y * 0.25, 2, dt);
    outer.current.rotation.z = THREE.MathUtils.damp(outer.current.rotation.z, 0.45 * (1 - cells) - state.pointer.x * 0.1, 2, dt);
    inner.current.rotation.y += dt * (0.35 - cells * 0.2);
  });

  return (
    <group ref={outer}>
      <group ref={inner}>
        <instancedMesh key={N} ref={mesh} args={[undefined, undefined, N]}>
          <sphereGeometry args={[1, 20, 16]} />
          <meshPhysicalMaterial roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.25} sheen={0.4} sheenColor="#ffffff" />
        </instancedMesh>
      </group>
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 9], fov: 45 }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 7, 16]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} />
      <directionalLight position={[-5, -2, -4]} intensity={0.5} color="#bfeee4" />
      <Environment resolution={256}>
        <color attach="background" args={["#dfeeea"]} />
        <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[8, 2, 1]} />
        <Lightformer form="ring" color="#a7f3e4" intensity={3} position={[-4, 0, 2]} scale={3} />
        <Lightformer form="ring" color="#ffd2c8" intensity={3} position={[4, -1, 2]} scale={3} />
      </Environment>
      <Helix />
      {/* 原子どうしのすき間に落ちる影で、分子模型らしい立体感を出す */}
      <EffectComposer>
        <N8AO halfRes aoRadius={0.35} intensity={2.2} distanceFalloff={0.6} />
      </EffectComposer>
    </FixedCanvas>
  );
}
