"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { tsumikiState } from "./state";

// 震度ごとの床の振幅（m）。1段ごとに、ゆらす → 止めて高さを測る、を繰り返す
const LEVELS = [
  { name: "3", amp: 0.03 },
  { name: "4", amp: 0.05 },
  { name: "5弱", amp: 0.08 },
  { name: "5強", amp: 0.11 },
  { name: "6弱", amp: 0.15 },
  { name: "6強", amp: 0.2 },
  { name: "7", amp: 0.26 },
];
const SHAKE_MS = 1700;
const REST_MS = 1400;
const MIN_HEIGHT = 1.5;
// 最初の高さの6割を下回ったら、倒れたとみなす
const KEEP = 0.6;

type Result = { h0: number; survived: number; h: number };

// 耐震テスト：いま積んである塔を、震度3から7まで順にゆらして、どこまで耐えるかを見る
export default function Shake({ run }: { run: number }) {
  const [level, setLevel] = useState(-1);
  const [phase, setPhase] = useState<"shake" | "rest" | "idle">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [warn, setWarn] = useState(false);
  const [trace, setTrace] = useState<number[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (run === 0) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setResult(null);
    const h0 = tsumikiState.height;
    if (h0 < MIN_HEIGHT) {
      setWarn(true);
      timers.current.push(window.setTimeout(() => setWarn(false), 2600));
      return;
    }
    setWarn(false);
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    const step = (i: number, t: number) => {
      at(t, () => {
        setLevel(i);
        setPhase("shake");
        tsumikiState.shake = LEVELS[i].amp;
      });
      at(t + SHAKE_MS, () => {
        tsumikiState.shake = 0;
        setPhase("rest");
      });
      at(t + SHAKE_MS + REST_MS, () => {
        const h = tsumikiState.height;
        if (h < h0 * KEEP) {
          finish({ h0, survived: i - 1, h });
        } else if (i === LEVELS.length - 1) {
          finish({ h0, survived: i, h });
        } else step(i + 1, 0);
      });
    };
    const finish = (r: Result) => {
      tsumikiState.shake = 0;
      setPhase("idle");
      setLevel(-1);
      setResult(r);
    };
    step(0, 300);
    const list = timers.current;
    return () => {
      list.forEach(clearTimeout);
      tsumikiState.shake = 0;
    };
  }, [run]);

  // 地震計：床のずれを細い線で描く
  useEffect(() => {
    if (phase === "idle") return;
    const buf: number[] = [];
    const id = window.setInterval(() => {
      buf.push(tsumikiState.floorX);
      if (buf.length > 60) buf.shift();
      setTrace([...buf]);
    }, 33);
    return () => window.clearInterval(id);
  }, [phase]);

  const line = trace.map((v, i) => `${i ? "L" : "M"}${(i * 4).toFixed(0)} ${(30 - v * 100).toFixed(1)}`).join(" ");
  const grade = result ? (result.survived >= 6 ? "耐震等級3 相当" : result.survived >= 4 ? "耐震等級2 相当" : result.survived >= 2 ? "耐震等級1 相当" : "要補強") : "";

  return (
    <AnimatePresence>
      {(level >= 0 || result || warn) && (
        <motion.div
          key="shake"
          className="pointer-events-auto absolute top-[86px] left-1/2 z-2 w-[min(92vw,340px)] -translate-x-1/2 rounded-[20px] bg-[#2b2118] p-5 text-[#f3ead9] shadow-[0_20px_50px_rgba(40,25,10,0.3)] max-sm:top-[230px]"
          initial={{ opacity: 0, y: -12, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12 }}
          data-ui
        >
          <p className="font-syne text-[11px] font-bold tracking-[0.3em] text-[#f2b705]">SHAKE TEST</p>
          {warn && <p className="mt-2 text-[14px] leading-[1.8]">まず {MIN_HEIGHT}m 以上に積んでから試してください。</p>}
          {level >= 0 && (
            <>
              <div className="mt-1 flex items-end justify-between">
                <p className="text-[40px] leading-none font-black">
                  <small className="text-[14px]">震度</small>
                  {LEVELS[level].name}
                </p>
                <p className="text-[12px] opacity-70">{phase === "shake" ? "ゆれています…" : "高さを測っています"}</p>
              </div>
              <svg viewBox="0 0 240 60" className="mt-3 h-[60px] w-full" aria-hidden>
                <line x1={0} x2={240} y1={30} y2={30} stroke="#f3ead9" strokeOpacity={0.15} />
                <path d={line} fill="none" stroke="#f2b705" strokeWidth={1.5} />
              </svg>
              <div className="mt-2 flex gap-1">
                {LEVELS.map((l, i) => (
                  <span key={l.name} className="h-1.5 flex-1 rounded-full" style={{ background: i <= level ? "#e4572e" : "#f3ead933" }} />
                ))}
              </div>
            </>
          )}
          {result && (
            <>
              <p className="mt-2 text-[22px] leading-[1.4] font-black">
                {result.survived < 0 ? "震度3で倒れました" : result.survived === LEVELS.length - 1 ? "震度7にも耐えました！" : `震度${LEVELS[result.survived].name}まで耐えました`}
              </p>
              <p className="mt-2 text-[13px] opacity-75">
                高さ {result.h0.toFixed(1)}m → {result.h.toFixed(1)}m ・ {grade}
              </p>
              <p className="mt-2 text-[12px] leading-[1.7] opacity-60">
                {result.survived >= 4 ? "低く、広く積むほど倒れにくくなります。いい土台です。" : "はしらを減らして、いたを横に渡すと強くなります。"}
              </p>
              <button onClick={() => setResult(null)} className="mt-3 text-[12px] underline underline-offset-4">
                とじる
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
