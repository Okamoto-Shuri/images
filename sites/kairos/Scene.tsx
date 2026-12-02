"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import FixedCanvas from "@/components/FixedCanvas";
import { DIALS, METALS, STRAPS, kairosState } from "./state";

const BG = "#0b0b0c";
// 歯車のモジュール（歯の大きさ）。半径 = M × 歯数 / 2
const M = 0.034;
const PLATE_R = 2.75;

/** 歯車の輪郭。spokes > 0 なら、リムとハブのあいだに肉抜きの窓をあける */
function gearShape(R: number, teeth: number, h: number, spokes: number, escape = false) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // ガンギ車は、先がとがって傾いた独特の歯
    const pts: [number, number][] = escape
      ? [
          [R - h, a],
          [R, a + step * 0.55],
          [R - h * 0.25, a + step * 0.62],
          [R - h, a + step * 0.7],
        ]
      : [
          [R - h, a],
          [R, a + step * 0.22],
          [R, a + step * 0.5],
          [R - h, a + step * 0.72],
        ];
    pts.forEach(([r, t], k) => {
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (spokes > 0) {
    const rim = R - h - Math.max(0.05, R * 0.1);
    const hub = Math.max(0.06, R * 0.18);
    const win = ((Math.PI * 2) / spokes) * 0.74;
    for (let i = 0; i < spokes; i++) {
      const a0 = (i / spokes) * Math.PI * 2;
      const p = new THREE.Path();
      p.absarc(0, 0, rim, a0, a0 + win, false);
      p.absarc(0, 0, hub, a0 + win, a0, true);
      p.closePath();
      s.holes.push(p);
    }
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.025, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

function gearGeometry(R: number, teeth: number, depth: number, spokes: number, escape = false) {
  return new THREE.ExtrudeGeometry(gearShape(R, teeth, Math.min(M * 2.2, R * 0.3), spokes, escape), {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 24,
  });
}

// 香箱 → 二番車 → 三番車 → 四番車 → ガンギ車。wheel はその軸の大きな歯車、pinion は前の歯車と噛み合う小さな歯車
const TRAIN = [
  { name: "barrel", wheel: 80, pinion: 0, spokes: 0, dir: 0 },
  { name: "center", wheel: 64, pinion: 10, spokes: 4, dir: 0.35 },
  { name: "third", wheel: 60, pinion: 8, spokes: 5, dir: 2.2 },
  { name: "fourth", wheel: 60, pinion: 8, spokes: 5, dir: 3.9 },
  { name: "escape", wheel: 15, pinion: 7, spokes: 5, dir: 5.1 },
];

function useTrain() {
  return useMemo(() => {
    const arbors: { pos: THREE.Vector2; R: number; r: number; ratio: number; wheel: THREE.BufferGeometry; pinion?: THREE.BufferGeometry }[] = [];
    let ratio = 1;
    TRAIN.forEach((t, i) => {
      const R = t.name === "escape" ? 0.36 : (M * t.wheel) / 2;
      const r = (M * t.pinion) / 2 + M * 0.4;
      const pos = new THREE.Vector2();
      if (i > 0) {
        const prev = arbors[i - 1];
        // 前の歯車の外周と、この軸のカナが重なる距離に置く
        const d = prev.R + r - M * 1.6;
        pos.set(prev.pos.x + Math.cos(t.dir) * d, prev.pos.y + Math.sin(t.dir) * d);
        // 噛み合う歯数の比で回転が速くなる（向きは交互に逆）
        ratio *= -(TRAIN[i - 1].wheel / t.pinion);
      }
      arbors.push({
        pos,
        R,
        r,
        ratio,
        wheel: gearGeometry(R, t.wheel, t.name === "barrel" ? 0.14 : 0.045, t.spokes, t.name === "escape"),
        pinion: t.pinion ? gearGeometry(r, t.pinion, 0.1, 0) : undefined,
      });
    });
    // 輪列全体の中心を、地板の中心に寄せる
    const c = arbors.reduce((v, a) => v.add(a.pos), new THREE.Vector2()).multiplyScalar(1 / arbors.length);
    arbors.forEach((a) => a.pos.sub(c));
    return arbors;
  }, []);
}

const tmp = new THREE.Color();

function Movement() {
  const root = useRef<THREE.Group>(null!);
  const wheels = useRef<(THREE.Group | null)[]>([]);
  const layers = useRef<(THREE.Group | null)[]>([]);
  const axles = useRef<(THREE.Mesh | null)[]>([]);
  const wheelMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const balance = useRef<THREE.Group>(null!);
  const balanceLayer = useRef<THREE.Group>(null!);
  const dialLayer = useRef<THREE.Group>(null!);
  const straps = useRef<THREE.Group>(null!);
  const hands = useRef<{ h: THREE.Mesh | null; m: THREE.Mesh | null; s: THREE.Mesh | null }>({ h: null, m: null, s: null });
  const ex = useRef(0);
  // 時計が実際に動いた時間（秒）。止まっているあいだは進まない
  const mt = useRef(0);
  const offset = useRef(Date.now() / 1000);
  const resetSeen = useRef(0);
  const train = useTrain();
  const esc = train[train.length - 1];

  const brass = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9a25a", metalness: 1, roughness: 0.28 }), []);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d4d8de", metalness: 1, roughness: 0.2 }), []);
  const caseMat = useMemo(() => new THREE.MeshStandardMaterial({ color: METALS[1].color, metalness: 1, roughness: 0.18, side: THREE.DoubleSide }), []);
  const dialMat = useMemo(() => new THREE.MeshStandardMaterial({ color: DIALS[0].color, metalness: 0.3, roughness: 0.35 }), []);
  const indexMat = useMemo(() => new THREE.MeshStandardMaterial({ color: DIALS[0].index, metalness: 0.8, roughness: 0.25 }), []);
  const strapMat = useMemo(() => new THREE.MeshStandardMaterial({ color: STRAPS[0].color, roughness: 0.7 }), []);
  const ruby = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#c0102a", roughness: 0.05, transmission: 0.3, emissive: "#5a0010", emissiveIntensity: 0.4 }), []);
  const hairspring = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 300; i++) {
      const a = (i / 300) * Math.PI * 2 * 9;
      const r = 0.06 + (i / 300) * 0.34;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  const balancePos = useMemo(() => {
    const out = esc.pos
      .clone()
      .normalize()
      .multiplyScalar(esc.pos.length() + esc.R + 0.55);
    return out.clampLength(0, PLATE_R - 0.85);
  }, [esc]);

  useFrame((state, dt) => {
    ex.current = THREE.MathUtils.damp(ex.current, kairosState.explode, 2.5, dt);
    const e = THREE.MathUtils.smootherstep(ex.current, 0, 1);
    const step = THREE.MathUtils.lerp(0.13, 0.62, e);

    // 巻き上げの節では、ゼンマイの残りで動く。ほどけきると止まり、残りが少ないと振り角が小さくなる
    const run = kairosState.wind ? THREE.MathUtils.smoothstep(kairosState.power, 0, 0.02) : 1;
    mt.current += dt * run;
    const amp = kairosState.wind ? 0.5 + 0.5 * Math.min(1, kairosState.power * 4) : 1;
    // 1秒に8振動。ガンギ車は振動ごとに半歯ずつ、カチッと進む
    const beats = mt.current * 8;
    const tick = Math.floor(beats) + THREE.MathUtils.smoothstep(beats % 1, 0, 0.22);
    const escAngle = -tick * (Math.PI / 15);
    train.forEach((a, i) => {
      const w = wheels.current[i];
      if (w) w.rotation.z = (escAngle * a.ratio) / esc.ratio;
      const L = layers.current[i];
      // 前の歯車と同じ高さにカナを置き、軸ごとに1段ずつ上がる
      if (L) L.position.z = 0.12 + Math.max(0, i - 1) * step;
      const wm = wheelMeshes.current[i];
      if (wm) wm.position.z = i === 0 ? 0 : step;
      const ax = axles.current[i];
      if (ax) {
        ax.scale.y = i === 0 ? 1.4 : step / 0.1;
        ax.position.z = i === 0 ? 0.07 : step / 2;
      }
    });
    balance.current.rotation.z = Math.sin(mt.current * Math.PI * 8) * 2.2 * amp * run;
    balanceLayer.current.position.z = 0.12 + (train.length - 1) * step + step * 0.6;
    dialLayer.current.position.z = 0.12 + (train.length + 0.4) * step + e * 0.6;
    straps.current.scale.setScalar(1 - e);
    straps.current.visible = e < 0.98;

    // 針は時計自身が刻んだ時間で進む（止まっていたぶんは遅れる）。reset で今の時刻に合わせ直す
    if (resetSeen.current !== kairosState.reset) {
      resetSeen.current = kairosState.reset;
      offset.current = Date.now() / 1000 - mt.current;
    }
    const now = new Date((offset.current + mt.current) * 1000);
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    if (hands.current.s) hands.current.s.rotation.z = -(Math.floor(sec * 8) / 8 / 60) * Math.PI * 2;
    if (hands.current.m) hands.current.m.rotation.z = -(min / 60) * Math.PI * 2;
    if (hands.current.h) hands.current.h.rotation.z = -(hr / 12) * Math.PI * 2;

    const k = 1 - Math.pow(0.02, dt);
    dialMat.color.lerp(tmp.set(DIALS[kairosState.dial].color), k);
    indexMat.color.lerp(tmp.set(DIALS[kairosState.dial].index), k);
    caseMat.color.lerp(tmp.set(METALS[kairosState.metal].color), k);
    strapMat.color.lerp(tmp.set(STRAPS[kairosState.strap].color), k);

    const narrow = Math.min(1, state.viewport.width / 11);
    root.current.position.x = THREE.MathUtils.damp(root.current.position.x, 2.7 * narrow, 2, dt);
    root.current.rotation.x = THREE.MathUtils.damp(root.current.rotation.x, THREE.MathUtils.lerp(-0.2, -1.05, e) - state.pointer.y * 0.15, 2.5, dt);
    root.current.rotation.y = THREE.MathUtils.damp(root.current.rotation.y, THREE.MathUtils.lerp(-0.3, 0.12, e) + state.pointer.x * 0.25, 2.5, dt);
    root.current.rotation.z = THREE.MathUtils.lerp(0, 0.25, e);
    root.current.position.y = THREE.MathUtils.lerp(-0.1, -1.5, e);
    const sc = THREE.MathUtils.lerp(0.72, 0.6, e) * (0.55 + 0.45 * narrow);
    root.current.scale.setScalar(sc);
  });

  return (
    <group ref={root} position={[2.5, -0.1, 0]} scale={0.78}>
      {/* 地板 */}
      <mesh rotation-x={Math.PI / 2} position-z={-0.05} material={steel}>
        <cylinderGeometry args={[PLATE_R, PLATE_R, 0.1, 96]} />
      </mesh>
      {/* ケースとベゼル */}
      <mesh material={caseMat} position-z={0.35} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[PLATE_R + 0.28, PLATE_R + 0.28, 0.9, 128, 1, true]} />
      </mesh>
      <mesh material={caseMat} position-z={-0.1}>
        <torusGeometry args={[PLATE_R + 0.14, 0.16, 20, 128]} />
      </mesh>
      {/* リュウズ */}
      <mesh material={caseMat} position={[PLATE_R + 0.45, 0, 0.15]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.18, 0.18, 0.3, 24]} />
      </mesh>
      <group ref={straps}>
        {[1, -1].map((s) => (
          <mesh key={s} material={strapMat} position={[0, s * (PLATE_R + 1.7), 0.05]}>
            <boxGeometry args={[1.9, 3.2, 0.18]} />
          </mesh>
        ))}
      </group>

      {train.map((a, i) => (
        <group
          key={i}
          ref={(el) => {
            layers.current[i] = el;
          }}
          position={[a.pos.x, a.pos.y, 0.12]}
        >
          <group
            ref={(el) => {
              wheels.current[i] = el;
            }}
          >
            {/* カナはこの段、歯車は1段上。そのあいだを軸でつなぐ */}
            {a.pinion && <mesh geometry={a.pinion} material={steel} position-z={-0.05} />}
            <mesh
              ref={(el) => {
                wheelMeshes.current[i] = el;
              }}
              geometry={a.wheel}
              material={i === train.length - 1 ? steel : brass}
            />
            <mesh
              ref={(el) => {
                axles.current[i] = el;
              }}
              material={steel}
              rotation-x={Math.PI / 2}
            >
              <cylinderGeometry args={[0.025, 0.025, 0.1, 8]} />
            </mesh>
          </group>
          <mesh material={ruby} position-z={-0.1}>
            <cylinderGeometry args={[0.05, 0.05, 0.03, 16]} />
          </mesh>
        </group>
      ))}

      <group ref={balanceLayer} position={[balancePos.x, balancePos.y, 0.8]}>
        <group ref={balance}>
          <mesh material={brass}>
            <torusGeometry args={[0.52, 0.045, 12, 64]} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} material={brass} rotation-z={(k / 3) * Math.PI * 2}>
              <boxGeometry args={[1.04, 0.05, 0.03]} />
            </mesh>
          ))}
          <lineSegments geometry={hairspring} position-z={0.05}>
            <lineBasicMaterial color="#9fb6d8" />
          </lineSegments>
        </group>
        <mesh material={ruby} position-z={0.06}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 16]} />
        </mesh>
      </group>

      <group ref={dialLayer} position-z={1}>
        {/* ベゼルは文字盤と一緒に持ち上がる */}
        <mesh material={caseMat} position-z={0.02}>
          <torusGeometry args={[PLATE_R + 0.12, 0.16, 20, 128]} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} material={dialMat}>
          <cylinderGeometry args={[PLATE_R - 0.05, PLATE_R - 0.05, 0.05, 96]} />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r = PLATE_R - 0.45;
          return (
            <mesh key={i} material={indexMat} position={[Math.sin(a) * r, Math.cos(a) * r, 0.05]} rotation-z={-a}>
              <boxGeometry args={[i % 3 === 0 ? 0.14 : 0.08, i % 3 === 0 ? 0.5 : 0.32, 0.04]} />
            </mesh>
          );
        })}
        <group position-z={0.1}>
          <mesh ref={(el) => void (hands.current.h = el)} material={caseMat}>
            <shapeGeometry args={[handShape(0.09, 1.3)]} />
          </mesh>
          <mesh ref={(el) => void (hands.current.m = el)} material={caseMat} position-z={0.03}>
            <shapeGeometry args={[handShape(0.06, 2.0)]} />
          </mesh>
          <mesh ref={(el) => void (hands.current.s = el)} position-z={0.06}>
            <shapeGeometry args={[handShape(0.02, 2.2, 0.5)]} />
            <meshStandardMaterial color="#d23a2a" />
          </mesh>
          <mesh material={caseMat} position-z={0.08} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.08, 0.08, 0.04, 20]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function handShape(w: number, len: number, tail = 0.3) {
  const s = new THREE.Shape();
  s.moveTo(-w, -tail);
  s.lineTo(w, -tail);
  s.lineTo(w * 0.6, len);
  s.lineTo(0, len + w);
  s.lineTo(-w * 0.6, len);
  s.closePath();
  return s;
}

export default function Scene() {
  return (
    <FixedCanvas camera={{ position: [0, 0, 9], fov: 40 }} gl={{ antialias: true }}>
      <color attach="background" args={[BG]} />
      <ambientLight intensity={0.2} />
      <directionalLight position={[3, 4, 6]} intensity={1.4} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} position={[0, 4, 4]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={2} color="#d8b56a" position={[-5, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[5, -2, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="circle" intensity={3} position={[0, 0, 8]} scale={2} />
      </Environment>
      <Movement />
      <EffectComposer>
        <Bloom mipmapBlur intensity={0.35} luminanceThreshold={0.85} />
        <Vignette darkness={0.8} offset={0.25} />
      </EffectComposer>
    </FixedCanvas>
  );
}
