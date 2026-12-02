"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";

// 揺らして比べる：いまの家と、診断書どおりに直した家を、同じ揺れにかける。上部構造評点が低いほど大きく傾く
const verdict = (s: number) =>
  s < 0.7 ? { t: "倒壊する可能性が高い", c: "#ff4a2a" } : s < 1 ? { t: "倒壊する可能性がある", c: "#ff9a2a" } : s < 1.5 ? { t: "一応、倒壊しない", c: "#2a6cff" } : { t: "倒壊しない", c: "#37c47a" };

function House({ score, run, label }: { score: number; run: number; label: string }) {
  // 揺れの大きさ（度）。評点1.0で3°、0.6なら8°ほど
  const amp = Math.min(10, 3 / Math.pow(score, 2));
  const falls = score < 0.7;
  const v = verdict(score);
  const keys = [0, amp * 0.3, -amp * 0.5, amp * 0.8, -amp, amp, -amp * 0.8, amp * 0.6, -amp * 0.4, amp * 0.2, 0];
  return (
    <figure className="flex flex-col items-center">
      <div className="relative h-[200px] w-full">
        <motion.svg
          key={run}
          viewBox="0 0 200 200"
          className="absolute inset-0 size-full"
          style={{ originX: 0.5, originY: 1 }}
          initial={{ rotate: 0, skewX: 0 }}
          animate={run ? { skewX: falls ? [...keys.slice(0, 8), 28] : keys } : { skewX: 0 }}
          transition={{ duration: 4.5, ease: "easeInOut" }}
          aria-hidden
        >
          {/* 骨組み。直した家は筋交いと金物が入る */}
          <path d="M40 190 V95 L100 45 L160 95 V190" fill="#f4f6f7" stroke="#1f2328" strokeWidth={4} strokeLinejoin="round" />
          <line x1={40} y1={140} x2={160} y2={140} stroke="#1f2328" strokeWidth={3} />
          <line x1={100} y1={95} x2={100} y2={190} stroke="#1f2328" strokeWidth={3} />
          {score >= 1 && (
            <>
              <line x1={40} y1={190} x2={100} y2={140} stroke="#2a6cff" strokeWidth={3} />
              <line x1={160} y1={190} x2={100} y2={140} stroke="#2a6cff" strokeWidth={3} />
              {[
                [40, 140],
                [160, 140],
                [100, 140],
              ].map(([x, y]) => (
                <rect key={x} x={x - 5} y={y - 5} width={10} height={10} fill="#2a6cff" />
              ))}
            </>
          )}
          <rect x={60} y={155} width={24} height={35} fill="#c9d3da" />
          <rect x={120} y={105} width={26} height={22} fill="#bcd6ff" />
          {run > 0 && score < 1 && (
            <motion.path d="M62 100 l10 12 l-6 8 l9 10" stroke="#ff4a2a" strokeWidth={2} fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 2.2, duration: 1 }} />
          )}
        </motion.svg>
        <div className="absolute inset-x-0 bottom-0 h-1.5 rounded-full bg-[#1f2328]/30" />
      </div>
      <figcaption className="mt-3 text-center">
        <p className="text-[12px] opacity-60">{label}</p>
        <p className="font-grotesk text-[26px] font-bold">評点 {score.toFixed(2)}</p>
        <AnimatePresence>
          {run > 0 && (
            <motion.p key={run} className="mt-1 text-[13px] font-bold" style={{ color: v.c }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 4.4 }}>
              {v.t}
            </motion.p>
          )}
        </AnimatePresence>
      </figcaption>
    </figure>
  );
}

export default function Quake({ before, after, fixed }: { before: number; after: number; fixed: number }) {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  return (
    <>
      <button onClick={() => (setOpen(true), setRun(0))} className="rounded-full bg-[#ff4a2a] px-4 py-2.5 text-[13px] font-bold text-white">
        揺らしてみる
      </button>
      {open &&
        createPortal(
          <motion.div
            className="fixed inset-0 z-90 grid place-items-center overflow-y-auto bg-[#1f2328]/55 p-4 font-jp text-[#1f2328] backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <motion.div className="w-[min(760px,100%)] rounded-[24px] bg-white p-6" initial={{ y: 30 }} animate={{ y: 0 }}>
              <p className="font-grotesk text-[11px] font-bold tracking-[0.3em] text-[#ff4a2a]">SHAKE TEST</p>
              <h3 className="mt-2 font-mincho text-[26px] font-extrabold">震度6強の揺れで、比べる。</h3>
              <p className="mt-2 text-[13px] leading-[1.8] opacity-70">
                {fixed ? `診断書に記録した構造の直し ${fixed} か所を反映しています。` : "まだ構造の不具合を記録していません。構造のレンズで見つけると、右の家が強くなります。"}
              </p>
              <motion.div className="mt-6 grid grid-cols-2 gap-6" animate={run ? { x: [0, -6, 6, -8, 8, -6, 6, -3, 3, 0] } : { x: 0 }} transition={{ duration: 4.5 }} key={run}>
                <House score={before} run={run} label="いまの家" />
                <House score={after} run={run} label="直したあとの家" />
              </motion.div>
              <div className="mt-6 flex gap-2">
                <button onClick={() => setRun((n) => n + 1)} className="rounded-full bg-[#ff4a2a] px-6 py-3 text-[13px] font-bold text-white">
                  {run ? "もう一度揺らす" : "揺らす"}
                </button>
                <button onClick={() => setOpen(false)} className="rounded-full border border-[#1f2328]/20 px-6 py-3 text-[13px] font-bold">
                  とじる
                </button>
              </div>
              <p className="mt-3 text-[11px] opacity-50">評点1.0以上で「一応倒壊しない」、1.5以上で「倒壊しない」。揺れ方は説明のための模式図です。</p>
            </motion.div>
          </motion.div>,
          document.body,
        )}
    </>
  );
}
