"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { mebukiState } from "./state";

const BG = "#f3efe4";

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** L-system の書き換えを n 回くり返す */
function rewrite(axiom: string, rules: Record<string, string>, n: number) {
  let s = axiom;
  for (let i = 0; i < n; i++) s = [...s].map((c) => rules[c] ?? c).join("");
  return s;
}

// parent: つながっている親の枝の番号（根元は -1）
type Seg = { start: THREE.Vector3; dir: THREE.Vector3; len: number; r: number; dist: number; parent: number };
type Tip = { pos: THREE.Vector3; q: THREE.Quaternion; dist: number; parent: number };

const AX = { L: new THREE.Vector3(1, 0, 0), H: new THREE.Vector3(0, 1, 0), U: new THREE.Vector3(0, 0, 1) };

/**
 * タートルグラフィックスで文字列を枝に変換する。
 * F/G: 前進して枝を1本置く  +/-: 左右に曲がる  &/^: 前後に倒す  /: 黄金角だけねじる  [ ]: 分岐の開始と終了  X/Y: 先端（葉や根毛を置く）
 */
function interpret(str: string, o: { len: number; r0: number; angle: number; tropism: THREE.Vector3; tropK: number; seed: number; down?: boolean }) {
  const rand = mulberry(o.seed);
  const segs: Seg[] = [];
  const tips: Tip[] = [];
  const tmp = new THREE.Quaternion();
  let pos = new THREE.Vector3();
  let q = new THREE.Quaternion();
  if (o.down) q.setFromAxisAngle(AX.L, Math.PI);
  let depth = 0;
  let dist = 0;
  let parent = -1;
  const stack: { pos: THREE.Vector3; q: THREE.Quaternion; depth: number; dist: number; parent: number }[] = [];
  const turn = (axis: THREE.Vector3, a: number) => q.multiply(tmp.setFromAxisAngle(axis, a));

  for (const c of str) {
    const a = o.angle * (0.75 + rand() * 0.5);
    if (c === "F" || c === "G") {
      // 少しだけランダムに揺らし、重力（または光）の方へ曲げる
      turn(AX.L, (rand() - 0.5) * 0.25);
      turn(AX.U, (rand() - 0.5) * 0.25);
      const dir = AX.H.clone().applyQuaternion(q).lerp(o.tropism, o.tropK).normalize();
      q.setFromUnitVectors(AX.H, dir).multiply(tmp.setFromAxisAngle(AX.H, rand() * Math.PI * 2));
      const len = o.len * (0.85 + rand() * 0.3);
      segs.push({ start: pos.clone(), dir, len, r: o.r0 * Math.pow(0.62, depth), dist, parent });
      parent = segs.length - 1;
      pos = pos.clone().addScaledVector(dir, len);
      dist += len;
    } else if (c === "+") turn(AX.U, a);
    else if (c === "-") turn(AX.U, -a);
    else if (c === "&") turn(AX.L, a);
    else if (c === "^") turn(AX.L, -a);
    else if (c === "/") turn(AX.H, 2.4);
    else if (c === "[") {
      stack.push({ pos: pos.clone(), q: q.clone(), depth, dist, parent });
      depth++;
    } else if (c === "]") {
      const s = stack.pop()!;
      pos = s.pos;
      q = s.q;
      depth = s.depth;
      dist = s.dist;
      parent = s.parent;
    } else if (c === "X" || c === "Y") tips.push({ pos: pos.clone(), q: q.clone(), dist, parent });
  }
  const maxDist = Math.max(...segs.map((s) => s.dist + s.len), ...tips.map((t) => t.dist));
  return { segs, tips, maxDist };
}

/**
 * 育ちきった形が指定の箱いっぱいに広がるよう、枝と先端の位置を拡大縮小する。
 * 横と縦の倍率は別々に決めるが、形が崩れないよう比は stretch 倍までにとどめる。
 * 太さは変えない（書き換え回数を増やしても幹の太さが保たれるように）。
 */
function fit(p: ReturnType<typeof interpret>, box: { up?: number; down?: number; half: number; halfZ?: number }, stretch = 1.5) {
  const b = new THREE.Box3();
  p.segs.forEach((s) => b.expandByPoint(s.start).expandByPoint(s.start.clone().addScaledVector(s.dir, s.len)));
  let kh = box.half / Math.max(-b.min.x, b.max.x);
  if (box.halfZ) kh = Math.min(kh, box.halfZ / Math.max(-b.min.z, b.max.z));
  let kv = box.up ? box.up / b.max.y : box.down! / -b.min.y;
  kh = Math.min(kh, kv * stretch);
  kv = Math.min(kv, kh * stretch);
  const k = new THREE.Vector3(kh, kv, kh);
  const end = new THREE.Vector3();
  p.segs.forEach((s) => {
    end.copy(s.start).addScaledVector(s.dir, s.len).multiply(k);
    s.start.multiply(k);
    s.dir.subVectors(end, s.start);
    s.len = s.dir.length();
    s.dir.normalize();
  });
  // 根元からの距離を測り直す。枝は親より後に並ぶので、親の先端までの距離を引き継げばよい
  const tipOf = (i: number) => (i < 0 ? 0 : p.segs[i].dist + p.segs[i].len);
  p.segs.forEach((s) => (s.dist = tipOf(s.parent)));
  p.tips.forEach((t) => {
    t.pos.multiply(k);
    t.dist = tipOf(t.parent);
  });
  p.maxDist = Math.max(...p.segs.map((s) => s.dist + s.len), ...p.tips.map((t) => t.dist));
  return p;
}

function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.45, 0.25, 0.4, 0.8, 0, 1.15);
  s.bezierCurveTo(-0.4, 0.8, -0.45, 0.25, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  // 葉脈に沿って少し折り曲げる
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35 - p.getY(i) * p.getY(i) * 0.08);
  g.computeVertexNormals();
  return g;
}

const dummy = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);

function Branches({ segs, maxDist, progress, color, sides = 6 }: { segs: Seg[]; maxDist: number; progress: () => number; color: string; sides?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, sides, 1).translate(0, 0.5, 0), [sides]);

  useFrame(() => {
    const reach = progress() * maxDist;
    segs.forEach((s, i) => {
      const f = THREE.MathUtils.clamp((reach - s.dist) / s.len, 0, 1);
      dummy.position.copy(s.start);
      dummy.quaternion.setFromUnitVectors(UP, s.dir);
      // 伸びている途中の枝は細く、伸びきると太くなる
      const r = s.r * (0.4 + 0.6 * THREE.MathUtils.clamp((reach - s.dist) / (maxDist * 0.3), 0, 1));
      // 節のつなぎ目に隙間が出ないよう、太さの分だけ長くして次の節と重ねる
      dummy.scale.set(f ? r : 0, s.len * f + r * f + 0.0001, f ? r : 0);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[geo, undefined, segs.length]} frustumCulled={false}>
      <meshStandardMaterial color={color} roughness={0.8} />
    </instancedMesh>
  );
}

const YELLOW = new THREE.Color("#c9b04a");
const tmpC = new THREE.Color();

// 水やりのしずく。rain が立つと、植物の上から土へ落ちる
function Rain() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const drops = useMemo(() => Array.from({ length: 60 }, () => ({ x: 0, y: -99, z: 0, v: 0 })), []);
  const last = useRef(0);
  useFrame((_, dt) => {
    mebukiState.rain = THREE.MathUtils.damp(mebukiState.rain, 0, 1.2, dt);
    if (mebukiState.rain > 0.2 && last.current <= 0) {
      last.current = 0.02;
      const d = drops.find((p) => p.y < -0.05);
      if (d) Object.assign(d, { x: (Math.random() - 0.5) * 2.4, y: 4.2 + Math.random(), z: (Math.random() - 0.5) * 1.6, v: 0 });
    }
    last.current -= dt;
    drops.forEach((d, i) => {
      if (d.y > -0.05) {
        d.v += 9.8 * dt;
        d.y -= d.v * dt;
      }
      dummy.position.set(d.x, d.y, d.z);
      dummy.quaternion.identity();
      dummy.scale.set(0.03, d.y > -0.05 ? 0.09 : 0, 0.03);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 60]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshPhysicalMaterial color="#8fd0ff" roughness={0.05} transmission={0.6} thickness={0.2} />
    </instancedMesh>
  );
}

// 育成ライト。「育ててみる」の節でだけ植物の上に現れ、強さで光る
function GrowLight() {
  const bar = useRef<THREE.Mesh>(null!);
  const lamp = useRef<THREE.PointLight>(null!);
  useFrame((_, dt) => {
    const on = mebukiState.care;
    bar.current.position.y = THREE.MathUtils.damp(bar.current.position.y, THREE.MathUtils.lerp(8, 4.9, on), 3, dt);
    const m = bar.current.material as THREE.MeshBasicMaterial;
    m.color.setRGB(1, 0.55, 0.85).multiplyScalar(0.3 + mebukiState.light * 2.2);
    lamp.current.intensity = on * mebukiState.light * 40;
  });
  return (
    <group>
      <mesh ref={bar} position={[0, 8, 0]}>
        <boxGeometry args={[2.6, 0.08, 0.35]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>
      <pointLight ref={lamp} position={[0, 4.6, 0.6]} color="#ff9ad8" distance={9} decay={1.5} />
    </group>
  );
}

function Plant() {
  const { stem, roots, fruits } = useMemo(() => {
    // 茎：X が「枝の先端」。1回の書き換えで3方向に分かれ、F は伸びながら倍になる
    // 5回書き換えて枝数を増やし、育ちきったとき画面の上端近くまで届く大きさに合わせる
    const stemStr = rewrite("X", { X: "F[&+X]/[&-X]//[&X]FX", F: "FF" }, 5);
    const stem = fit(interpret(stemStr, { len: 0.1, r0: 0.13, angle: 0.8, tropism: new THREE.Vector3(0, 1, 0), tropK: 0.035, seed: 4 }), { up: 4.7, half: 3 });
    // 根：重力の方へ向かう、細かく分かれる系。横にも広げ、土の箱いっぱいに収める
    const rootStr = rewrite("G[&&Y]//[&&Y]//[&&Y]//[&&Y]Y", { Y: "G[&+Y][&-Y]/GY", G: "GG" }, 4);
    const roots = fit(interpret(rootStr, { len: 0.075, r0: 0.08, angle: 0.8, tropism: new THREE.Vector3(0, -1, 0), tropK: 0.06, seed: 9, down: true }), { down: 2.85, half: 1.7, halfZ: 1.1 });
    const fruits = stem.tips.filter((_, i) => i % 29 === 3);
    return { stem, roots, fruits };
  }, []);
  const leafGeo = useMemo(leafGeometry, []);
  const leaves = useRef<THREE.InstancedMesh>(null!);
  const fruit = useRef<THREE.InstancedMesh>(null!);
  const seed = useRef<THREE.Mesh>(null!);
  const grow = useRef(mebukiState.grow);

  // 育ち具合を3つに分ける：根が先に伸び、少し遅れて茎、最後に実
  const rootP = () => THREE.MathUtils.clamp(grow.current * 2.2, 0, 1);
  const stemP = () => THREE.MathUtils.clamp((grow.current - 0.2) * 1.45, 0, 1);

  // 葉の色。元気がなくなると黄ばむので、元の色を覚えておいて毎回そこから混ぜる
  const leafBase = useMemo(() => {
    const rand = mulberry(2);
    return stem.tips.map(() => new THREE.Color("#5fae4a").offsetHSL((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.12));
  }, [stem]);
  const painted = useRef(-1);
  const health = useRef(1);
  useEffect(() => {
    leafBase.forEach((c, i) => leaves.current.setColorAt(i, c));
    leaves.current.instanceColor!.needsUpdate = true;
  }, [leafBase]);

  useFrame((state, dt) => {
    grow.current = THREE.MathUtils.damp(grow.current, mebukiState.grow, 2, dt);
    health.current = THREE.MathUtils.damp(health.current, mebukiState.health, 3, dt);
    if (Math.abs(health.current - painted.current) > 0.01) {
      painted.current = health.current;
      leafBase.forEach((c, i) => leaves.current.setColorAt(i, tmpC.copy(c).lerp(YELLOW, (1 - health.current) * (0.6 + (i % 5) * 0.08))));
      leaves.current.instanceColor!.needsUpdate = true;
    }
    const reach = stemP() * stem.maxDist;
    const t = state.clock.elapsedTime;
    stem.tips.forEach((tip, i) => {
      const a = THREE.MathUtils.clamp((reach - tip.dist) / 0.35, 0, 1);
      dummy.position.copy(tip.pos);
      dummy.quaternion.copy(tip.q);
      // 風にそよぐ
      dummy.rotateX(0.5 + Math.sin(t * 1.4 + i) * 0.12);
      dummy.scale.setScalar(0.26 * THREE.MathUtils.smootherstep(a, 0, 1));
      dummy.updateMatrix();
      leaves.current.setMatrixAt(i, dummy.matrix);
    });
    leaves.current.instanceMatrix.needsUpdate = true;

    const ripe = THREE.MathUtils.clamp((grow.current - 0.82) * 6, 0, 1);
    fruits.forEach((f, i) => {
      const a = THREE.MathUtils.clamp(ripe * 1.6 - (i % 4) * 0.2, 0, 1);
      dummy.position.copy(f.pos).add(new THREE.Vector3(0, -0.08, 0));
      dummy.quaternion.identity();
      dummy.scale.setScalar(0.1 * THREE.MathUtils.smootherstep(a, 0, 1));
      dummy.updateMatrix();
      fruit.current.setMatrixAt(i, dummy.matrix);
    });
    fruit.current.instanceMatrix.needsUpdate = true;

    seed.current.scale.setScalar(Math.max(0.001, 1 - stemP() * 3));
  });

  return (
    <group>
      <Branches segs={stem.segs} maxDist={stem.maxDist} progress={stemP} color="#4d8a3a" />
      <Branches segs={roots.segs} maxDist={roots.maxDist} progress={rootP} color="#fbf3dc" sides={5} />
      <instancedMesh ref={leaves} args={[leafGeo, undefined, stem.tips.length]} frustumCulled={false}>
        <meshStandardMaterial side={THREE.DoubleSide} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={fruit} args={[undefined, undefined, fruits.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 20, 20]} />
        <meshPhysicalMaterial color="#e2432f" roughness={0.25} clearcoat={1} />
      </instancedMesh>
      <mesh ref={seed} position={[0, -0.02, 0]} scale={1}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color="#8a5a2b" roughness={0.6} />
      </mesh>
    </group>
  );
}

// 土の断面：上から表土、黒土、赤土、砂礫。半透明にして中の根を見せる
const LAYERS = [
  { h: 0.08, color: "#7cb35a", opacity: 0.95 },
  { h: 0.7, color: "#4a3526", opacity: 0.4 },
  { h: 0.9, color: "#6b4c33", opacity: 0.32 },
  { h: 0.8, color: "#9a7652", opacity: 0.3 },
  { h: 0.5, color: "#b9ab94", opacity: 0.6 },
];

function Soil() {
  const pebbles = useRef<THREE.InstancedMesh>(null!);
  const top = useRef<THREE.MeshStandardMaterial>(null!);
  const dry = useMemo(() => new THREE.Color(LAYERS[1].color).offsetHSL(0, -0.05, 0.12), []);
  const wet = useMemo(() => new THREE.Color(LAYERS[1].color).offsetHSL(0, 0, -0.12), []);
  // 黒土は、水分が多いほど濃く湿って見える
  useFrame(() => top.current.color.copy(dry).lerp(wet, mebukiState.water));
  const W = 3.6;
  const D = 2.4;
  let y = 0;
  const layers = LAYERS.map((l) => {
    const cy = y - l.h / 2 + (l === LAYERS[0] ? l.h : 0);
    if (l !== LAYERS[0]) y -= l.h;
    return { ...l, cy };
  });

  useEffect(() => {
    const rand = mulberry(21);
    for (let i = 0; i < 90; i++) {
      dummy.position.set((rand() - 0.5) * (W - 0.2), -0.9 - rand() * 2.0, (rand() - 0.5) * (D - 0.2));
      dummy.scale.set(0.03 + rand() * 0.07, 0.025 + rand() * 0.04, 0.03 + rand() * 0.06);
      dummy.rotation.set(rand() * 3, rand() * 3, 0);
      dummy.updateMatrix();
      pebbles.current.setMatrixAt(i, dummy.matrix);
    }
    pebbles.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      {layers.map((l, i) => (
        <mesh key={i} position={[0, l.cy, 0]} renderOrder={1}>
          <boxGeometry args={[W, l.h, D]} />
          <meshStandardMaterial ref={i === 1 ? top : undefined} color={l.color} transparent opacity={l.opacity} depthWrite={false} roughness={1} />
        </mesh>
      ))}
      <instancedMesh ref={pebbles} args={[undefined, undefined, 90]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#a39a8c" roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}

function Diorama() {
  const group = useRef<THREE.Group>(null!);
  useFrame((state, dt) => {
    // 広い画面では右に寄せ、狭い画面では中央に置いて少し縮める（育ちきると横幅がおよそ6になる）
    const vw = state.viewport.width;
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, 2.4 * THREE.MathUtils.clamp((vw - 5) / 6, 0, 1), 2, dt);
    group.current.scale.setScalar(0.85 * Math.min(1, vw / 4.2));
    group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.5 + state.pointer.x * 0.3;
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0.12 - state.pointer.y * 0.08, 2, dt);
  });
  return (
    <group ref={group} position={[2.4, -0.9, 0]} scale={0.85}>
      <Plant />
      <Soil />
      <Rain />
      <GrowLight />
    </group>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0.6, 10], fov: 40 }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 12, 22]} />
      <hemisphereLight args={["#fff8e7", "#6b4c33", 1.1]} />
      <directionalLight position={[4, 8, 5]} intensity={2.2} color="#fff1cc" />
      <directionalLight position={[-5, 2, -3]} intensity={0.6} color="#cfe8ff" />
      <Diorama />
    </FixedCanvas>
  );
}
