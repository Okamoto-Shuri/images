"use client";

import { canvasDpr } from "@/lib/device";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";

type Sake = { name: string; price: number };

const PAPERS = [
  { id: "kinari", label: "生成り", bg: "#efe6cf", ink: "#1b1a18", accent: "#b8322a" },
  { id: "ai", label: "藍", bg: "#1f3552", ink: "#f2ead8", accent: "#e0b24a" },
  { id: "shu", label: "朱", bg: "#b8322a", ink: "#f7efe0", accent: "#1b1a18" },
  { id: "sumi", label: "墨", bg: "#1b1a18", ink: "#efe6cf", accent: "#c9a24a" },
];

const WORDS = ["祝 還暦", "祝 御結婚", "御礼", "祝 御就職", "おつかれさま"];

const LW = 560;
const LH = 720;

/** ラベルを 2D Canvas に描く。縦書きは1文字ずつ下へ並べる */
function drawLabel(c: HTMLCanvasElement, o: { name: string; word: string; sake: string; paper: (typeof PAPERS)[number]; date: string }) {
  const g = c.getContext("2d")!;
  const mincho = getComputedStyle(document.documentElement).getPropertyValue("--f-mincho").trim() || "serif";
  const p = o.paper;
  g.fillStyle = p.bg;
  g.fillRect(0, 0, LW, LH);
  // 和紙の繊維
  g.globalAlpha = 0.08;
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = i % 2 ? p.ink : "#ffffff";
    g.lineWidth = Math.random() * 1.2;
    const x = Math.random() * LW;
    const y = Math.random() * LH;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = p.ink;
  g.lineWidth = 3;
  g.strokeRect(24, 24, LW - 48, LH - 48);
  g.lineWidth = 1;
  g.strokeRect(34, 34, LW - 68, LH - 68);

  g.fillStyle = p.ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  // 名前：大きく縦書き
  const name = o.name || "澄川";
  const size = Math.min(150, 520 / Math.max(1, name.length));
  g.font = `800 ${size}px ${mincho}, serif`;
  const total = size * 1.05 * name.length;
  [...name].forEach((ch, i) => g.fillText(ch, LW / 2, LH / 2 - total / 2 + size * 1.05 * (i + 0.5) - 10));
  // 贈る言葉：右上に小さく縦書き
  g.font = `600 44px ${mincho}, serif`;
  [...o.word].forEach((ch, i) => g.fillText(ch === " " ? "" : ch, LW - 86, 96 + i * 48));
  // 銘柄と日付：左下に縦書き
  g.font = `500 28px ${mincho}, serif`;
  [...o.sake.replace("澄川 ", "")].slice(0, 16).forEach((ch, i) => g.fillText(ch, 80, 96 + i * 32));
  [...o.date].forEach((ch, i) => g.fillText(ch, 118, 96 + i * 32));
  // 落款
  g.fillStyle = p.accent;
  g.fillRect(LW - 110, LH - 130, 64, 64);
  g.fillStyle = p.bg;
  g.font = `800 26px ${mincho}, serif`;
  g.fillText("澄", LW - 78, LH - 112);
  g.fillText("川", LW - 78, LH - 84);
}

// 一升瓶の断面（半径, 高さ）。LatheGeometry で回して瓶にする
const PROFILE: [number, number][] = [
  [0, 0],
  [0.5, 0],
  [0.53, 0.05],
  [0.53, 1.95],
  [0.5, 2.15],
  [0.32, 2.6],
  [0.18, 2.95],
  [0.165, 3.45],
  [0.19, 3.5],
  [0.19, 3.72],
  [0, 3.72],
];

function Bottle({ canvas, version, paper }: { canvas: HTMLCanvasElement; version: number; paper: string }) {
  const group = useRef<THREE.Group>(null!);
  const drag = useRef({ on: false, x: 0, v: 0.4 });
  const glass = useMemo(() => new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 64), []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [canvas]);
  useEffect(() => {
    tex.needsUpdate = true;
  }, [tex, version]);

  // ドラッグで回し、離すと惰性で回り続ける
  useEffect(() => {
    const up = () => (drag.current.on = false);
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d.on) return;
      d.v = (e.clientX - d.x) * 0.012;
      d.x = e.clientX;
      group.current.rotation.y += d.v;
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  // 手を離すと惰性が止まり、ラベルが正面に戻ってゆっくり左右に揺れる
  useFrame((state, dt) => {
    const d = drag.current;
    if (d.on) return;
    d.v = THREE.MathUtils.damp(d.v, 0, 3, dt);
    const g = group.current;
    g.rotation.y += d.v;
    if (Math.abs(d.v) < 0.01) {
      const front = Math.round(g.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, front + Math.sin(state.clock.elapsedTime * 0.6) * 0.45, 1.5, dt);
    }
  });

  return (
    <group
      ref={group}
      position={[0, -1.86, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        drag.current.on = true;
        drag.current.x = e.clientX;
      }}
    >
      <mesh geometry={glass}>
        <meshPhysicalMaterial color="#1f3a2a" roughness={0.08} metalness={0.1} clearcoat={1} clearcoatRoughness={0.05} sheen={0.2} />
      </mesh>
      {/* 胴のラベル（正面に 110° ぶん巻く） */}
      <mesh position-y={1.05}>
        <cylinderGeometry args={[0.535, 0.535, 1.36, 64, 1, true, -0.96, 1.92]} />
        <meshStandardMaterial map={tex} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* 肩のラベル */}
      <mesh position-y={2.02}>
        <cylinderGeometry args={[0.52, 0.535, 0.12, 64, 1, true]} />
        <meshStandardMaterial color={paper} roughness={0.9} />
      </mesh>
      {/* 口の金の封 */}
      <mesh position-y={3.62}>
        <cylinderGeometry args={[0.205, 0.2, 0.26, 32]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.25} />
      </mesh>
    </group>
  );
}

// 名入れの一升瓶：名前と贈る言葉を入れると、回せる3Dの瓶のラベルに刷られる
export default function Label({ lineup }: { lineup: Sake[] }) {
  const [name, setName] = useState("");
  const [word, setWord] = useState(WORDS[0]);
  const [sake, setSake] = useState(0);
  const [paper, setPaper] = useState(0);
  const [version, setVersion] = useState(0);
  const [canvas] = useState(() => (typeof document === "undefined" ? null : Object.assign(document.createElement("canvas"), { width: LW, height: LH })));
  const [ready, setReady] = useState(false);

  const [fonts, setFonts] = useState(0);
  useEffect(() => {
    setReady(true);
    // 明朝体の読み込みを待ってから描き直す（先に描くと代わりのフォントで刷られる）
    document.fonts.ready.then(() => setFonts((n) => n + 1));
  }, []);

  useEffect(() => {
    if (!canvas) return;
    const d = new Date();
    const date = `令和${d.getFullYear() - 2018}年${d.getMonth() + 1}月吉日`;
    drawLabel(canvas, { name, word, sake: lineup[sake].name, paper: PAPERS[paper], date });
    setVersion((v) => v + 1);
  }, [canvas, name, word, sake, paper, lineup, fonts]);

  const price = Math.round((lineup[sake].price * 1.8) / 100) * 100 + 1100;

  return (
    <section className="px-[7vw] py-[12vh]" data-label>
      <div className="grid items-center gap-10 border border-[#e9e2cf]/12 bg-[#0e1420]/80 p-[clamp(20px,4vw,48px)] backdrop-blur-[10px] lg:grid-cols-[1fr_minmax(0,460px)]" data-panel>
        <div className="relative aspect-[4/5] w-full cursor-grab touch-none active:cursor-grabbing">
          {ready && canvas && (
            <Canvas camera={{ position: [0, 0.1, 7.4], fov: 38 }} dpr={canvasDpr(2)} gl={{ antialias: true }}>
              <ambientLight intensity={0.4} />
              <directionalLight position={[3, 4, 5]} intensity={1.6} />
              <Environment resolution={128}>
                <Lightformer form="rect" intensity={4} position={[-3, 2, 3]} scale={[1.2, 6, 1]} />
                <Lightformer form="rect" intensity={2} position={[3, 1, 2]} scale={[0.6, 5, 1]} color="#ffe2b0" />
              </Environment>
              <Bottle canvas={canvas} version={version} paper={PAPERS[paper].bg} />
            </Canvas>
          )}
          <p className="pointer-events-none absolute inset-x-0 bottom-0 text-center text-[12px] opacity-50">ドラッグで瓶を回せます</p>
        </div>

        <div>
          <p className="font-serif text-[14px] tracking-[0.2em] text-[#5aa0c8] italic">Name label</p>
          <h2 className="mt-2 font-mincho text-[clamp(28px,3.4vw,44px)] leading-[1.4] font-extrabold">名入れの一升瓶を、贈る。</h2>
          <p className="mt-3 text-[14px] leading-[1.9] opacity-75">入れた名前が、その場で瓶のラベルに刷られます。還暦祝いや、退職される上司への贈りものに。</p>

          <label className="mt-6 block text-[12px] tracking-[0.2em] opacity-70">
            名前（8文字まで）
            <input
              value={name}
              onChange={(e) => setName(e.target.value.replace(/\s/g, "").slice(0, 8))}
              placeholder="例：山田太郎"
              className="mt-2 block w-full border-b border-[#e9e2cf]/30 bg-transparent py-2 font-mincho text-[22px] tracking-normal outline-none focus:border-[#5aa0c8]"
            />
          </label>

          <p className="mt-5 text-[12px] tracking-[0.2em] opacity-70">贈る言葉</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {WORDS.map((w) => (
              <button key={w} onClick={() => setWord(w)} className={`rounded-full border px-3 py-1.5 font-mincho text-[13px] ${word === w ? "border-[#e9e2cf] bg-[#e9e2cf] text-[#0e1420]" : "border-[#e9e2cf]/25"}`}>
                {w}
              </button>
            ))}
          </div>

          <p className="mt-5 text-[12px] tracking-[0.2em] opacity-70">ラベルの紙</p>
          <div className="mt-2 flex gap-2">
            {PAPERS.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setPaper(i)}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] ${paper === i ? "border-[#e9e2cf]" : "border-[#e9e2cf]/20"}`}
              >
                <i className="size-4 rounded-full ring-1 ring-[#e9e2cf]/30" style={{ background: p.bg }} />
                {p.label}
              </button>
            ))}
          </div>

          <label className="mt-5 block text-[12px] tracking-[0.2em] opacity-70">
            中身
            <select
              value={sake}
              onChange={(e) => setSake(Number(e.target.value))}
              className="mt-2 block w-full border-b border-[#e9e2cf]/30 bg-transparent py-2 font-mincho text-[16px] tracking-normal outline-none"
            >
              {lineup.map((s, i) => (
                <option key={s.name} value={i} className="bg-[#0e1420]">
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-6 flex items-baseline justify-between border-t border-[#e9e2cf]/15 pt-5">
            <span className="text-[13px] opacity-70">一升（1.8L）・名入れ込み</span>
            <strong className="font-serif text-[30px]">¥{price.toLocaleString()}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
