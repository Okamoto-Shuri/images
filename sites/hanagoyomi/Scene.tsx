"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import FixedCanvas from "@/components/FixedCanvas";
import { scrollState } from "@/lib/scroll";
import { MONTHS, hanaState } from "./state";

const BG = "#fbf1ef";

/** 花びら1枚の形。根元が細く、先が丸く、内側にくぼみ、先端が外へ反る */
function petalGeometry(len: number, wid: number, cup: number, curl: number) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const v = p.getY(i) + 0.5;
    const profile = Math.pow(Math.sin(Math.PI * Math.min(v * 0.92 + 0.04, 1)), 0.65) * (0.55 + 0.45 * v);
    const X = x * wid * profile;
    p.setXYZ(i, X, v * len, (X / wid) ** 2 * -cup + v * v * curl);
  }
  g.computeVertexNormals();
  return g;
}

type Ring = { n: number; len: number; wid: number; cup: number; curl: number; open: number; delay: number };

// 小さい花。外側から3重の花びら。内側ほど小さく、遅れて開く
const SMALL: Ring[] = [
  { n: 5, len: 1.25, wid: 0.95, cup: 0.9, curl: 0.35, open: 1.35, delay: 0 },
  { n: 8, len: 1.0, wid: 0.75, cup: 0.8, curl: 0.25, open: 1.0, delay: 0.15 },
  { n: 13, len: 0.7, wid: 0.5, cup: 0.6, curl: 0.15, open: 0.65, delay: 0.3 },
];

// 大輪。芍薬のように細めの花びらを6重に重ねる
const LARGE: Ring[] = [
  { n: 13, len: 1.4, wid: 0.8, cup: 0.9, curl: 0.45, open: 1.5, delay: 0 },
  { n: 13, len: 1.28, wid: 0.78, cup: 0.9, curl: 0.38, open: 1.3, delay: 0.06 },
  { n: 21, len: 1.12, wid: 0.66, cup: 0.85, curl: 0.3, open: 1.1, delay: 0.12 },
  { n: 21, len: 0.95, wid: 0.56, cup: 0.8, curl: 0.22, open: 0.9, delay: 0.18 },
  { n: 34, len: 0.75, wid: 0.44, cup: 0.7, curl: 0.15, open: 0.68, delay: 0.25 },
  { n: 34, len: 0.52, wid: 0.32, cup: 0.6, curl: 0.1, open: 0.45, delay: 0.32 },
];

// 茎を束ねる位置（花束の中の座標）。布の包みもここで絞る
const TIE = new THREE.Vector3(0, -3.4, 0.2);

/** 決まった並びの乱数。花の配置や咲く順番を、読み込むたびに同じにする */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 花束の花。ドーム状に並べ、3輪に1輪を大輪にする。
// head は花束の中での花の位置、bloom は hanaState.open のどこで咲き始め、どこで満開になるか。
// bloom の終わりはすべて 1 以下なので、最後までスクロールすると全部が満開になる
const FLOWER_COUNT = 26;
const FLOWERS = (() => {
  const rand = seeded(7);
  const center = new THREE.Vector3(0, -1.4, 0);
  const maxPolar = THREE.MathUtils.degToRad(72);
  return Array.from({ length: FLOWER_COUNT }, (_, i) => {
    const cos = 1 - (1 - Math.cos(maxPolar)) * ((i + 0.5) / FLOWER_COUNT);
    const sin = Math.sqrt(1 - cos * cos);
    const phi = i * 2.39996 + 0.6;
    const radius = 2.8 + (rand() - 0.5) * 0.35;
    const head = new THREE.Vector3(sin * Math.cos(phi), cos, sin * Math.sin(phi)).multiplyScalar(radius).add(center);
    const large = i % 3 === 0;
    const start = rand() * 0.7;
    return {
      head: head.toArray() as [number, number, number],
      scale: large ? 0.68 + rand() * 0.2 : 0.38 + rand() * 0.16,
      large,
      bloom: [start, Math.min(1, start + 0.2 + rand() * 0.12)] as [number, number],
    };
  });
})();

const target = new THREE.Color();
const inner = new THREE.Color();
const petalDummy = new THREE.Object3D();
petalDummy.rotation.order = "YXZ";
// 閉じ切ったつぼみの形。花びらの傾き、幅、反り（外への膨らみ）の倍率
const BUD_TILT = -0.02;
const BUD_WIDTH = 0.45;
const BUD_CURL = 0.2;
const UP = new THREE.Vector3(0, 1, 0);

/** 花の向き。束ねた位置から外へ開くように横方向を強めに傾け、正面（カメラ側）にも少し向ける */
function headQuaternion(head: [number, number, number]) {
  const d = new THREE.Vector3(...head).sub(TIE);
  d.x *= 1.6;
  d.z = d.z * 1.6 + 1.8;
  return new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
}

/** 花の付け根から束ねた位置を通り、その下で少し広がる茎 */
function stemGeometry(head: [number, number, number]) {
  const h = new THREE.Vector3(...head);
  const out = new THREE.Vector3(h.x, 0, h.z);
  const mid = h.clone().lerp(TIE, 0.55).addScaledVector(out, 0.12);
  const tie = TIE.clone().addScaledVector(out, 0.05);
  const end = TIE.clone().add(new THREE.Vector3(0, -1.6, 0)).addScaledVector(out, 0.22);
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([h, mid, tie, end]), 32, 0.035, 6);
}

/** 花びらの段ごとのマテリアル。外側は月の色、内側ほど inner に寄せる */
function useRingMaterials(rings: Ring[]) {
  const mats = useMemo(
    () => rings.map(() => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.4 })),
    [rings]
  );
  const mix = (i: number) => (i / Math.max(rings.length - 1, 1)) * 0.6;
  useEffect(() => {
    const m = MONTHS[hanaState.month];
    mats.forEach((mat, i) => mat.color.set(m.color).lerp(new THREE.Color(m.inner), (i / Math.max(rings.length - 1, 1)) * 0.6));
  }, [mats, rings]);
  useFrame((_, dt) => {
    const m = MONTHS[hanaState.month];
    target.set(m.color);
    inner.set(m.inner);
    mats.forEach((mat, i) => mat.color.lerp(target.clone().lerp(inner, mix(i)), 1 - Math.pow(0.02, dt)));
  });
  return mats;
}

function Flower({
  rings,
  geos,
  mats,
  head,
  scale,
  bloom,
  seed,
}: {
  rings: Ring[];
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  head: [number, number, number];
  scale: number;
  bloom: [number, number];
  seed: number;
}) {
  const spinner = useRef<THREE.Group>(null!);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const stamenMesh = useRef<THREE.InstancedMesh>(null!);
  const quat = useMemo(() => headQuaternion(head), [head]);
  // 花びらごとの角度と開きのゆらぎ。花びらが多いので少し不揃いにして自然に見せる
  const jitter = useMemo(
    () => rings.map((r) => Array.from({ length: r.n }, (_, i) => ({ a: Math.sin(seed * 12.9 + i * 78.2) * (0.5 / r.n), o: Math.sin(seed * 3.1 + i * 4.7) * 0.06 }))),
    [rings, seed]
  );
  const stamenCount = rings.length > 3 ? 55 : 34;
  useEffect(() => {
    for (let i = 0; i < stamenCount; i++) {
      const a = i * 2.39996;
      const r = Math.sqrt(i / stamenCount) * 0.22;
      petalDummy.position.set(Math.cos(a) * r, 0.05 + (0.22 - r) * 0.5 + (rings.length - 3) * 0.04, Math.sin(a) * r);
      petalDummy.rotation.set(0, 0, 0);
      petalDummy.scale.set(1, 1, 1);
      petalDummy.updateMatrix();
      stamenMesh.current.setMatrixAt(i, petalDummy.matrix);
    }
    stamenMesh.current.instanceMatrix.needsUpdate = true;
  }, [rings, stamenCount]);
  const open = useRef(0);
  const spin = (0.1 - (seed % 3) * 0.02) * (seed % 2 ? -1 : 1);

  useFrame((state, dt) => {
    // 花ごとの咲く区間に割り当て直す
    const local = THREE.MathUtils.clamp((hanaState.open - bloom[0]) / (bloom[1] - bloom[0]), 0, 1);
    open.current = THREE.MathUtils.damp(open.current, local, 1.6, dt);
    const t = state.clock.elapsedTime + seed * 2.3;

    rings.forEach((r, ri) => {
      const mesh = meshes.current[ri];
      if (!mesh) return;
      const o = THREE.MathUtils.smootherstep(THREE.MathUtils.clamp((open.current - r.delay) / (1 - r.delay), 0, 1), 0, 1);
      for (let i = 0; i < r.n; i++) {
        const j = jitter[ri][i];
        petalDummy.position.set(0, ri * 0.04, 0);
        // 呼吸するように、わずかに開閉する（つぼみのうちは揺らさない）
        petalDummy.rotation.set(THREE.MathUtils.lerp(BUD_TILT, r.open + j.o, o) + Math.sin(t * 1.2 + i + ri) * 0.025 * o, (i / r.n) * Math.PI * 2 + ri * 0.4 + j.a, 0);
        // つぼみのうちは花びらを細く、反りを弱くして、先のすぼまった形にする
        petalDummy.scale.set(THREE.MathUtils.lerp(BUD_WIDTH, 1, o), 1, THREE.MathUtils.lerp(BUD_CURL, 1, o));
        petalDummy.updateMatrix();
        mesh.setMatrixAt(i, petalDummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });

    spinner.current.rotation.y += dt * spin;
    // 雄しべは花が開き始めてから見せる（つぼみの外にはみ出さないように）
    stamenMesh.current.scale.setScalar(Math.max(THREE.MathUtils.smoothstep(open.current, 0.05, 0.4), 0.001));
  });

  return (
    <group position={head} quaternion={quat} scale={scale}>
      <group ref={spinner}>
        {rings.map((r, ri) => (
          <instancedMesh
            key={ri}
            ref={(el) => {
              meshes.current[ri] = el;
            }}
            args={[geos[ri], mats[ri], r.n]}
            frustumCulled={false}
          />
        ))}
        <instancedMesh ref={stamenMesh} args={[undefined, undefined, stamenCount]} frustumCulled={false}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshStandardMaterial color="#f2c14e" roughness={0.5} />
        </instancedMesh>
      </group>
    </group>
  );
}

/**
 * 花束を包む布。束ねた位置（y=0）で細く絞り、上へ向かってひだを寄せながら広がる。
 * 正面（+z）側は低く切れ込ませて花を見せ、縁は波打たせる。絞った位置の下にも少し布を残す
 */
function wrapGeometry({ height, r0, r1, frontCut, below, wave }: { height: number; r0: number; r1: number; frontCut: number; below: number; wave: number }) {
  const segU = 160;
  const segV = 48;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= segV; j++) {
    const v = j / segV;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const th = u * Math.PI * 2;
      const top = height * (1 - frontCut * (1 + Math.cos(th)) * 0.5) + Math.sin(th * 5 + wave) * 0.14 + Math.sin(th * 11 + wave * 2) * 0.05;
      const y = -below + v * (top + below);
      const k = Math.max(y, 0) / height;
      let r = y >= 0 ? r0 + (r1 - r0) * Math.pow(k, 0.8) : r0 + -y * 0.32;
      // ひだ。上へいくほど深く、縁は外へ少し折り返す
      r *= 1 + Math.sin(th * 9 + wave) * 0.07 * (y >= 0 ? k : 0.4) + Math.sin(th * 23) * 0.015;
      r += THREE.MathUtils.smoothstep(v, 0.82, 1) * 0.22;
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i;
      const b = a + segU + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** 布の織り目。細かい縦横の筋を 2D Canvas で描き、凹凸（bump）に使う */
function weaveTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) {
    ctx.fillStyle = `rgba(255,255,255,${0.12 + Math.random() * 0.12})`;
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.1})`;
    ctx.fillRect(0, i, 256, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(24, 10);
  return t;
}

function Wrap() {
  const outer = useMemo(() => wrapGeometry({ height: 2.9, r0: 0.34, r1: 2.5, frontCut: 0.42, below: 1.3, wave: 0 }), []);
  const lining = useMemo(() => wrapGeometry({ height: 2.7, r0: 0.3, r1: 2.25, frontCut: 0.22, below: 0.4, wave: 2.1 }), []);
  const weave = useMemo(() => weaveTexture(), []);
  const bowLoop = useMemo(() => new THREE.TorusGeometry(0.26, 0.055, 12, 40), []);
  return (
    <group position={TIE}>
      {/* 外側はリネン、内側に淡いピンクの薄布を重ねる */}
      <mesh geometry={outer}>
        <meshPhysicalMaterial color="#efe3d3" side={THREE.DoubleSide} roughness={0.92} sheen={1} sheenColor="#fff6ea" sheenRoughness={0.6} bumpMap={weave} bumpScale={0.6} />
      </mesh>
      <mesh geometry={lining}>
        <meshPhysicalMaterial color="#f4d3d8" side={THREE.DoubleSide} roughness={0.8} sheen={1} sheenColor="#ffffff" sheenRoughness={0.3} transparent opacity={0.85} bumpMap={weave} bumpScale={0.3} />
      </mesh>
      {/* 絞った位置に巻くサテンのリボンと蝶結び */}
      <mesh>
        <cylinderGeometry args={[0.4, 0.4, 0.2, 40, 1, true]} />
        <meshPhysicalMaterial color="#b9475f" side={THREE.DoubleSide} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.3} />
      </mesh>
      <group position={[0, 0, 0.44]}>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh geometry={bowLoop} position={[s * 0.27, 0.06, 0]} rotation={[0, 0, s * 0.35]} scale={[1, 0.6, 0.35]}>
              <meshPhysicalMaterial color="#b9475f" roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.3} />
            </mesh>
            <mesh position={[s * 0.16, -0.45, 0.02]} rotation={[0.1, 0, s * 0.28]}>
              <boxGeometry args={[0.14, 0.8, 0.02]} />
              <meshPhysicalMaterial color="#b9475f" roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.3} />
            </mesh>
          </group>
        ))}
        <mesh scale={[1, 0.8, 0.6]}>
          <sphereGeometry args={[0.09, 16, 12]} />
          <meshPhysicalMaterial color="#a93d55" roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/** 花のすき間を埋める葉。包みの口から外へ向けて、2色の緑で散らす */
const LEAF_COUNT = 44;
function Leaves() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geo = useMemo(() => petalGeometry(1.2, 0.42, 0.35, 0.3), []);
  useEffect(() => {
    const rand = seeded(21);
    const dummy = new THREE.Object3D();
    dummy.rotation.order = "YXZ";
    const dark = new THREE.Color("#35573f");
    const light = new THREE.Color("#6f9a6a");
    const c = new THREE.Color();
    for (let i = 0; i < LEAF_COUNT; i++) {
      const psi = i * 2.39996 + rand() * 0.4;
      const rb = 0.3 + rand() * 1.1;
      dummy.position.set(Math.sin(psi) * rb, 1.6 + rand() * 1.4, Math.cos(psi) * rb).add(TIE);
      dummy.rotation.set(0.35 + rand() * 0.9, psi, (rand() - 0.5) * 0.6);
      dummy.scale.setScalar(0.8 + rand() * 0.7);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.setColorAt(i, c.copy(dark).lerp(light, rand()));
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={mesh} args={[geo, undefined, LEAF_COUNT]} frustumCulled={false}>
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.6} />
    </instancedMesh>
  );
}

function Bouquet() {
  const group = useRef<THREE.Group>(null!);
  const smallGeos = useMemo(() => SMALL.map((r) => petalGeometry(r.len, r.wid, r.cup, r.curl)), []);
  const largeGeos = useMemo(() => LARGE.map((r) => petalGeometry(r.len, r.wid, r.cup, r.curl)), []);
  const stems = useMemo(() => FLOWERS.map((f) => stemGeometry(f.head)), []);
  const smallMats = useRingMaterials(SMALL);
  const largeMats = useRingMaterials(LARGE);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const narrow = Math.min(1, state.viewport.width / 11);
    const g = group.current;
    g.position.x = THREE.MathUtils.damp(g.position.x, 2.3 * narrow, 2, dt);
    // 花束ごと、ゆっくり左右に揺れる
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, 0.4 - state.pointer.y * 0.15, 2, dt);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, Math.sin(t * 0.25) * 0.3 + state.pointer.x * 0.3, 2, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, -0.12 + Math.sin(t * 0.4) * 0.03, 2, dt);
  });

  return (
    <group ref={group} position={[2.3, 0.6, 0]} scale={0.62}>
      {FLOWERS.map((f, i) => (
        <Flower
          key={i}
          rings={f.large ? LARGE : SMALL}
          geos={f.large ? largeGeos : smallGeos}
          mats={f.large ? largeMats : smallMats}
          head={f.head}
          scale={f.scale}
          bloom={f.bloom}
          seed={i}
        />
      ))}
      {stems.map((s, i) => (
        <mesh key={i} geometry={s}>
          <meshStandardMaterial color="#3f6b4f" roughness={0.7} />
        </mesh>
      ))}
      <Leaves />
      <Wrap />
    </group>
  );
}

const COUNT = 160;
const dummy = new THREE.Object3D();

/** 画面いっぱいに舞い落ちる花びら。スクロールが速いほど風が強くなる */
function FallingPetals() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const geo = useMemo(() => petalGeometry(0.22, 0.17, 0.12, 0.04), []);
  const items = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        pos: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8 - 1),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2),
        speed: 0.3 + Math.random() * 0.5,
        phase: i * 1.7,
        tint: Math.random() * 0.5,
      })),
    []
  );
  const wind = useRef(0);
  const c = useMemo(() => new THREE.Color(), []);
  const white = useMemo(() => new THREE.Color("#ffffff"), []);

  useFrame((state, dt) => {
    hanaState.gust = THREE.MathUtils.damp(hanaState.gust, 0, 1.5, dt);
    wind.current = THREE.MathUtils.damp(wind.current, Math.min(Math.abs(scrollState.velocity) * 0.08, 3) + hanaState.gust * 2.5, 2, dt);
    const t = state.clock.elapsedTime;
    const m = MONTHS[hanaState.month];
    const base = new THREE.Color(m.color);
    items.forEach((it, i) => {
      it.pos.y -= it.speed * dt * (1 + wind.current * 0.6);
      it.pos.x += (Math.sin(t * 0.8 + it.phase) * 0.35 + wind.current * 0.9) * dt;
      if (it.pos.y < -6.5) it.pos.y = 6.5;
      if (it.pos.x > 9) it.pos.x = -9;
      it.rot.x += it.spin.x * dt * (1 + wind.current);
      it.rot.y += it.spin.y * dt;
      it.rot.z += it.spin.z * dt;
      dummy.position.copy(it.pos);
      dummy.rotation.copy(it.rot);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
      mesh.current.getColorAt(i, c);
      mesh.current.setColorAt(i, c.lerp(base.clone().lerp(white, it.tint), 1 - Math.pow(0.05, dt)));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;
  });

  useEffect(() => {
    const m = MONTHS[hanaState.month];
    items.forEach((it, i) => mesh.current.setColorAt(i, c.set(m.color).lerp(white, it.tint)));
    mesh.current.instanceColor!.needsUpdate = true;
  }, [items, c, white]);

  return (
    <instancedMesh ref={mesh} args={[geo, undefined, COUNT]} frustumCulled={false}>
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.6} />
    </instancedMesh>
  );
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 8], fov: 45 }}>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 7, 16]} />
      <hemisphereLight args={["#ffffff", "#f3c9cf", 1.2]} />
      <directionalLight position={[3, 6, 6]} intensity={1.8} color="#fff4ea" />
      <directionalLight position={[-4, -2, 3]} intensity={0.5} color="#ffd6e0" />
      <Bouquet />
      <FallingPetals />
    </FixedCanvas>
  );
}
