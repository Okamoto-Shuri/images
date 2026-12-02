"use client";

import { useEffect, useRef, useState } from "react";
import { BOTTOM, FULL, drink, sakeState, toggleGold } from "./state";

const C = 2 * Math.PI * 20;

function label() {
  const s = sakeState;
  if (performance.now() - s.spilledAt < 900) return "こぼれた！";
  if (s.pouring) return "とくとく…";
  if (s.masu > 0.02) return "升まであふれて";
  if (s.level > FULL + 0.004) return "表面張力";
  const f = (s.level - BOTTOM) / (FULL - BOTTOM);
  if (f < 0.02) return "空っぽ";
  if (f < 0.35) return "ほんの少し";
  if (f < 0.65) return "半分ほど";
  if (f < 0.93) return "八分目";
  return "なみなみ";
}

/** 猪口の酒の量を見せ、注ぐ・金箔・飲み干すを操作する */
export default function Controls() {
  const ring = useRef<SVGCircleElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [gold, setGold] = useState(false);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const f = Math.min(1, Math.max(0, (sakeState.level - BOTTOM) / (FULL - BOTTOM)));
      ring.current!.style.strokeDashoffset = String(C * (1 - f));
      pct.current!.textContent = String(Math.round(f * 100));
      text.current!.textContent = label();
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  const hold = (v: boolean) => () => (sakeState.holding = v);
  const btn = "rounded-full border border-[#e9e2cf]/25 px-3.5 py-2 text-[12px] font-bold transition-colors hover:bg-[#e9e2cf]/10";

  return (
    <div
      data-panel
      className="fixed right-5 bottom-[72px] z-50 flex items-center gap-2 rounded-full border border-[#e9e2cf]/15 bg-[#0e1420]/70 p-1.5 pr-2 font-jp text-[#e9e2cf] backdrop-blur-[12px]"
    >
      <div className="relative size-12 shrink-0">
        <svg viewBox="0 0 48 48" className="size-full -rotate-90">
          <circle cx="24" cy="24" r="20" fill="none" stroke="#e9e2cf" strokeOpacity={0.12} strokeWidth={3} />
          <circle ref={ring} cx="24" cy="24" r="20" fill="none" stroke="#5aa0c8" strokeWidth={3} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C} />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-serif text-[13px]">
          <span ref={pct}>0</span>
          <small className="text-[8px]">%</small>
        </span>
      </div>
      <span ref={text} aria-live="polite" className="w-[7.5em] text-[12px] max-sm:hidden" />
      <button
        onPointerDown={hold(true)}
        onPointerUp={hold(false)}
        onPointerLeave={hold(false)}
        onPointerCancel={hold(false)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), (sakeState.holding = true))}
        onKeyUp={hold(false)}
        onContextMenu={(e) => e.preventDefault()}
        className="touch-none rounded-full bg-[#5aa0c8] px-4 py-2 text-[12px] font-bold text-[#0e1420] select-none active:scale-95"
      >
        長押しで注ぐ
      </button>
      <button onClick={() => setGold(toggleGold())} aria-pressed={gold} className={`${btn} ${gold ? "border-[#f0c75e] text-[#f0c75e]" : ""}`}>
        金箔
      </button>
      <button onClick={drink} className={btn}>
        飲み干す
      </button>
    </div>
  );
}
