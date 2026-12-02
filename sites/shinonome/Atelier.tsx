"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { museumState } from "./state";

const STYLES = ["色面", "マーブリング", "波紋", "格子"];

// 夜明けから夜までの空の色。ここから3色を選ぶ
const COLORS = ["#1d2a4d", "#4a2b5e", "#0e4b4f", "#27352c", "#121212", "#c46b7a", "#e0707a", "#b8412f", "#e8b25c", "#f7b267", "#e6c878", "#7cc6b8", "#6a74c9", "#f2ead8", "#dfe3da", "#1f4e9c"];

const SLOTS = [
  { k: "a", label: "地の色" },
  { k: "b", label: "主の色" },
  { k: "c", label: "差し色" },
] as const;

// アトリエ：画風と3色と偶然を選ぶと、回廊の突き当たりの額にその絵が描かれる
export default function Atelier() {
  const [mine, setMine] = useState({ ...museumState.mine });
  const [slot, setSlot] = useState<"a" | "b" | "c">("b");
  const [title, setTitle] = useState("");
  const [hung, setHung] = useState(false);

  useEffect(() => {
    museumState.mine = mine;
  }, [mine]);

  const update = (p: Partial<typeof mine>) => {
    setHung(false);
    setMine((m) => ({ ...m, ...p }));
  };

  return (
    <div className="pointer-events-auto w-[min(100%,400px)] border border-[#ece5d8]/12 bg-[#0d0b0a]/80 p-7 backdrop-blur-[10px]" data-atelier-panel>
      <p className="font-serif text-[14px] tracking-[0.3em] text-[#c9a86a] italic">Atelier</p>
      <h2 className="mt-2 font-mincho text-[clamp(26px,2.6vw,36px)] font-semibold">回廊の最後に、あなたの一枚を。</h2>
      <p className="mt-2 text-[13px] leading-[1.9] opacity-70">正面の額が、あなたのキャンバスです。画風と色を選ぶと、その場で絵が描き替わります。</p>

      <p className="mt-5 text-[12px] tracking-[0.2em] text-[#c9a86a]">画風</p>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {STYLES.map((s, i) => (
          <button key={s} onClick={() => update({ style: i })} className={`border py-2 text-[12px] ${mine.style === i ? "border-[#c9a86a] bg-[#c9a86a] text-[#0d0b0a]" : "border-[#ece5d8]/20"}`}>
            {s}
          </button>
        ))}
      </div>

      <div className="mt-5 flex gap-2">
        {SLOTS.map((s) => (
          <button
            key={s.k}
            onClick={() => setSlot(s.k)}
            className={`flex flex-1 items-center gap-2 border px-2 py-2 text-[12px] ${slot === s.k ? "border-[#c9a86a]" : "border-[#ece5d8]/15"}`}
          >
            <i className="size-4 rounded-full ring-1 ring-[#ece5d8]/30" style={{ background: mine[s.k] }} />
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-8 gap-1.5">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => update({ [slot]: c })}
            className={`aspect-square rounded-full ring-offset-2 ring-offset-[#0d0b0a] ${mine[slot] === c ? "ring-2 ring-[#c9a86a]" : ""}`}
            style={{ background: c }}
            aria-label={`${SLOTS.find((s) => s.k === slot)!.label}を ${c} にする`}
          />
        ))}
      </div>

      <label className="mt-5 block text-[12px] tracking-[0.2em] text-[#c9a86a]">
        偶然
        <input type="range" min={0} max={20} step={0.1} value={mine.seed} onChange={(e) => update({ seed: Number(e.target.value) })} className="mt-2 block w-full accent-[#c9a86a]" />
      </label>

      <input
        value={title}
        onChange={(e) => {
          setHung(false);
          setTitle(e.target.value.slice(0, 16));
        }}
        placeholder="作品の題名"
        aria-label="作品の題名"
        className="mt-4 w-full border-b border-[#ece5d8]/25 bg-transparent py-2 font-mincho text-[18px] outline-none placeholder:text-[#ece5d8]/35 focus:border-[#c9a86a]"
      />
      <button onClick={() => setHung(true)} className="mt-5 w-full bg-[#c9a86a] py-3 text-[14px] font-bold text-[#0d0b0a]">
        額に入れて、飾る
      </button>
      <AnimatePresence>
        {hung && (
          <motion.div className="mt-4 border border-[#c9a86a]/40 p-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <p className="font-serif text-[12px] text-[#c9a86a] italic">No. 09 — 特別出品</p>
            <p className="mt-1 font-mincho text-[20px]">{title || "無題"}</p>
            <p className="mt-1 text-[12px] opacity-60">
              {STYLES[mine.style]}、デジタル · {new Date().getFullYear()}
            </p>
            <p className="mt-3 text-[12px] leading-[1.8] opacity-70">会期中、ご来館のうえ受付でこの画面を見せると、ロビーの大型モニターに24時間飾ります（※架空の企画です）。</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
