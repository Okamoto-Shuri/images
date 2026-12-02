"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";

const FLOORS = Array.from({ length: 15 }, (_, i) => 45 - i * 3);

/** 到着のチャイム（ポーン） */
function chime() {
  try {
    const ctx = new AudioContext();
    [880, 660].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.28;
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.2);
    });
    window.setTimeout(() => ctx.close(), 2000);
  } catch {}
}

// エレベーターの操作盤。階を押すと扉が閉まり、階数表示が進み、着いた階の眺めへ扉がひらく
export default function Elevator({ floor, onFloor }: { floor: number; onFloor: (f: number) => void }) {
  const [target, setTarget] = useState<number | null>(null);
  const [shown, setShown] = useState(floor);
  const [doors, setDoors] = useState(false);
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => () => void tl.current?.kill(), []);
  useEffect(() => {
    if (target === null) setShown(floor);
  }, [floor, target]);

  const go = (f: number) => {
    if (target !== null || f === floor) return;
    setTarget(f);
    setDir(f > floor ? "up" : "down");
    setDoors(true);
    const o = { v: floor };
    let last = floor;
    // 扉が閉まってから動き出し、途中の階を通過しながら進む
    tl.current = gsap
      .timeline()
      .to(o, {
        v: f,
        delay: 0.7,
        duration: Math.max(1.4, Math.abs(f - floor) * 0.07),
        ease: "power2.inOut",
        onUpdate: () => {
          const cur = Math.round(o.v);
          if (cur !== last) {
            last = cur;
            setShown(cur);
            onFloor(cur);
          }
        },
      })
      .add(() => {
        chime();
        setDir(null);
        setDoors(false);
      })
      .add(() => setTarget(null), "+=0.9");
  };

  return (
    <>
      <div className="rounded-2xl bg-[linear-gradient(160deg,#dfe3e8,#b9c0c9)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_30px_rgba(31,58,95,0.2)]">
        {/* 階数表示 */}
        <div className="mb-4 flex items-center justify-between rounded-lg bg-[#10151c] px-4 py-2 font-mono text-[#ffb347] shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]">
          <span className="text-[18px]">{dir === "up" ? "▲" : dir === "down" ? "▼" : "・"}</span>
          <span className="text-[34px] leading-none tabular-nums [text-shadow:0_0_10px_#ffb347]">{String(shown).padStart(2, " ")}</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {FLOORS.map((f) => {
            const lit = target === f || (target === null && f === floor);
            return (
              <button
                key={f}
                onClick={() => go(f)}
                aria-label={`${f}階`}
                className={`grid aspect-square place-items-center rounded-full border font-grotesk text-[13px] font-bold transition-[box-shadow,color,border-color] ${
                  lit ? "border-[#ffb347] text-[#9a5a10] shadow-[0_0_0_2px_#ffb347,0_0_14px_#ffb347]" : "border-[#8b96a3] text-[#4b5663] shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]"
                } bg-[radial-gradient(circle_at_40%_35%,#fff,#d7dce2)]`}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {/* 扉：画面全体を左右から閉じ、着いたらひらく */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {doors && (
              <motion.div className="pointer-events-none fixed inset-0 z-90 flex" initial="open" animate="shut" exit="open">
                {[-1, 1].map((s) => (
                  <motion.div
                    key={s}
                    className={`h-full w-1/2 bg-[linear-gradient(90deg,#aeb6c0,#e4e8ec_40%,#c3c9d1_60%,#9aa3ae)] ${s < 0 ? "border-r border-[#7c8793]" : "border-l border-[#7c8793]"}`}
                    variants={{ open: { x: `${s * 100}%` }, shut: { x: "0%" } }}
                    transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
                  />
                ))}
                <motion.p
                  className="absolute top-1/2 left-1/2 -translate-1/2 rounded-md bg-[#10151c]/85 px-5 py-2 font-mono text-[40px] text-[#ffb347] tabular-nums"
                  variants={{ open: { opacity: 0 }, shut: { opacity: 1, transition: { delay: 0.5 } } }}
                >
                  {dir === "up" ? "▲ " : dir === "down" ? "▼ " : ""}
                  {shown}F
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
