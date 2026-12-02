"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { helixState } from "./state";

const NEED = 8;

/** 「ドクン」という低い音 */
function thump(ctx: AudioContext) {
  const t = ctx.currentTime;
  [0, 0.14].forEach((d, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(70 - i * 12, t + d);
    o.frequency.exponentialRampToValueAtTime(38, t + d + 0.12);
    g.gain.setValueAtTime(i ? 0.35 : 0.6, t + d);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start(t + d);
    o.stop(t + d + 0.2);
  });
}

// 手首の脈に合わせてタップすると、間隔から心拍数を出す。測った速さで背景のらせんと心電図が脈打つ
export default function Pulse({ onBpm }: { onBpm: (bpm: number | null) => void }) {
  const taps = useRef<number[]>([]);
  const ctx = useRef<AudioContext | null>(null);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const [ring, setRing] = useState(0);

  useEffect(
    () => () => {
      ctx.current?.close();
      helixState.bpm = 64;
    },
    []
  );

  const tap = () => {
    const now = performance.now();
    const t = taps.current;
    // 2.5秒あいたら測り直し
    if (t.length && now - t[t.length - 1] > 2500) t.length = 0;
    t.push(now);
    try {
      ctx.current ??= new AudioContext();
      thump(ctx.current);
    } catch {}
    helixState.kick = 1;
    setRing((r) => r + 1);
    setCount(Math.min(t.length, NEED));
    if (t.length >= NEED) {
      // 間隔の中央値から求める（1回だけずれたタップに引っぱられないように）
      const iv = t.slice(-NEED).slice(1).map((v, i) => v - t.slice(-NEED)[i]).sort((a, b) => a - b);
      const bpm = Math.round(60000 / iv[Math.floor(iv.length / 2)]);
      if (bpm >= 35 && bpm <= 200) {
        setResult(bpm);
        helixState.bpm = bpm;
        onBpm(bpm);
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const el = document.querySelector("[data-pulse]");
      const r = el?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > innerHeight) return;
      e.preventDefault();
      tap();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const reset = () => {
    taps.current = [];
    setCount(0);
    setResult(null);
    helixState.bpm = 64;
    onBpm(null);
  };

  const note =
    result === null
      ? null
      : result < 60
        ? "ゆったりとした脈です。運動の習慣がある方によく見られます。"
        : result <= 100
          ? "安静時の目安（60〜100）の範囲です。"
          : "少し速めです。深呼吸をして、1分ほど休んでから測り直してみてください。";

  return (
    <div className="mt-8 grid items-center gap-8 border-t border-[#0d2b2e]/10 pt-8 md:grid-cols-[auto_1fr]" data-pulse>
      <div className="relative grid size-[170px] place-items-center">
        <AnimatePresence>
          <motion.span
            key={ring}
            className="absolute inset-0 rounded-full border-2 border-[#ff6b5b]"
            initial={{ scale: 0.7, opacity: ring ? 0.8 : 0 }}
            animate={{ scale: 1.25, opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />
        </AnimatePresence>
        <motion.button
          onPointerDown={(e) => {
            e.preventDefault();
            tap();
          }}
          whileTap={{ scale: 0.9 }}
          className="relative grid size-[150px] touch-none place-content-center rounded-full bg-[#ff6b5b] text-white shadow-[0_20px_40px_-10px_#ff6b5b] select-none"
          aria-label="脈に合わせてタップ"
        >
          <span className="text-[34px] leading-none">♥</span>
          <span className="mt-2 text-[12px] font-bold">脈に合わせて</span>
          <span className="text-[12px] font-bold">タップ</span>
        </motion.button>
      </div>
      <div>
        <p className="text-[12px] font-bold tracking-[0.2em] text-[#0f766e]">あなたの脈を測る</p>
        <p className="mt-2 max-w-[520px] text-[14px] leading-[1.9] text-[#0d2b2e]/75">
          片方の手首の内側に人さし指と中指をそっと当て、とくん、と感じるたびにボタン（またはスペースキー）を押してください。{NEED}回で、背景のらせんと心電図があなたの速さで脈打ちはじめます。
        </p>
        <div className="mt-4 flex items-center gap-1.5" aria-hidden>
          {Array.from({ length: NEED }, (_, i) => (
            <span key={i} className={`size-2.5 rounded-full transition-colors ${i < count ? "bg-[#ff6b5b]" : "bg-[#0d2b2e]/15"}`} />
          ))}
        </div>
        <AnimatePresence mode="wait">
          {result !== null && (
            <motion.div key={result} className="mt-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="text-[15px]">
                あなたの心拍数は <b className="font-inter text-[28px] text-[#ff6b5b]">{result}</b> bpm。{note}
              </p>
              <p className="mt-1 text-[12px] text-[#0d2b2e]/55">
                ※ タップの間隔から出した目安で、診断ではありません。気になる方は「心臓ドック」オプションで詳しく調べられます。
                <button onClick={reset} className="ml-2 underline underline-offset-4">
                  測り直す
                </button>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
