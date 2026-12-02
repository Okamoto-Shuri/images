"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion, useAnimate, useSpring, useTransform } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import { charsIn } from "@/lib/anim";
import { PARTS, period, speed, type PartKey } from "./state";
import Survey from "./Survey";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

type Mode = "craft" | "orbit" | "shoot";

/** 値が変わると、ばねで追いかけて表示する数字 */
function Num({ value, digits = 1 }: { value: number; digits?: number }) {
  const s = useSpring(value, { stiffness: 90, damping: 20 });
  useEffect(() => s.set(value), [s, value]);
  const text = useTransform(s, (v) => v.toFixed(digits));
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

// 高度ごとの、大気の抵抗で落ちてくるまでのおおよその年数
const lifetime = (h: number) =>
  h < 400
    ? "1年ほどで大気圏に落ちます"
    : h < 500
      ? "3年ほど、推進系で高度を保てます"
      : h < 650
        ? "設計寿命の7年、高度を保てます"
        : "25年以上残るため、運用後に推進系で落とします";

const panel = "rounded-[18px] border border-white/12 bg-[#050a14]/70 backdrop-blur-[16px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("craft");
  const [selected, setSelected] = useState<PartKey | null>(null);
  const [exploded, setExploded] = useState(false);
  const [altitude, setAltitude] = useState(550);
  const [shade, animate] = useAnimate();
  const busy = useRef(false);

  useGSAP(
    () => {
      charsIn("[data-title]", { stagger: 0.035, delay: 0.4 });
      gsap.from("[data-fade]", { opacity: 0, y: 14, stagger: 0.08, delay: 0.9 });
    },
    { scope: root },
  );

  // 画面を一度暗くしてから、機体と軌道を切り替える
  const switchMode = async (next: Mode) => {
    if (next === mode || busy.current) return;
    busy.current = true;
    await animate(shade.current, { opacity: 1 }, { duration: 0.35, ease: "easeIn" });
    setSelected(null);
    setMode(next);
    await animate(shade.current, { opacity: 0 }, { duration: 0.7, ease: "easeOut", delay: 0.1 });
    busy.current = false;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") setSelected(null);
      const n = parseInt(e.key, 10);
      if (mode === "craft" && n >= 1 && n <= PARTS.length) setSelected(PARTS[n - 1].key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  const part = PARTS.find((p) => p.key === selected);
  const T = period(altitude) / 60;

  return (
    <MotionConfig reducedMotion="user">
      <Scene mode={mode === "shoot" ? "orbit" : mode} selected={selected} exploded={exploded} altitude={altitude} onSelect={setSelected} />
      <SiteChrome slug="orbital" />
      <main ref={root} className="pointer-events-none fixed inset-0 z-1 font-jp text-[#eaf2ff]">
        <div ref={shade} className="absolute inset-0 z-10 bg-[#02040a] opacity-0" />

        <div className="absolute top-[86px] left-5 max-w-[420px] sm:left-8">
          <p className="font-mono text-[11px] tracking-[0.3em] text-[#7fe0ff]" data-fade>
            ORBITAL WORKS — EARTH OBSERVATION
          </p>
          <h1 className="mt-3 text-[clamp(26px,3.2vw,44px)] leading-[1.35] font-black" data-title data-intro>
            180kgの衛星で、
            <br />
            地球を毎日撮る。
          </h1>
          <p className="mt-4 text-[13px] leading-[1.9] opacity-70 max-sm:hidden" data-fade>
            福井の工場で、小型の地球観測衛星をつくっています。機体をドラッグして回し、部品をクリックしてみてください。
          </p>
        </div>

        {/* 機体 / 軌道 の切り替え */}
        <div
          className="pointer-events-auto absolute top-[86px] right-5 flex rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur-[10px] sm:right-8 max-sm:top-[196px]"
          data-fade
        >
          {(
            [
              ["craft", "機体"],
              ["orbit", "軌道"],
              ["shoot", "撮影"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} onClick={() => switchMode(k)} className="relative px-5 py-2 text-[13px] font-bold" aria-pressed={mode === k}>
              {mode === k && (
                <motion.span
                  layoutId="orbital-mode"
                  className="absolute inset-0 rounded-full bg-[#eaf2ff]"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <span className={`relative ${mode === k ? "text-[#02040a]" : ""}`}>{label}</span>
            </button>
          ))}
        </div>

        {mode === "craft" && (
          <>
            {/* 部品の説明 */}
            <AnimatePresence mode="wait">
              {part && (
                <motion.aside
                  key={part.key}
                  className={`pointer-events-auto absolute top-[150px] right-5 w-[min(340px,calc(100vw-40px))] p-6 sm:right-8 max-md:top-auto max-md:bottom-[150px] ${panel}`}
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20, transition: { duration: 0.15 } }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                >
                  <div className="flex items-start justify-between">
                    <p className="font-mono text-[12px] text-[#7fe0ff]">
                      {part.no} / {part.en}
                    </p>
                    <button
                      onClick={() => setSelected(null)}
                      className="-mt-1 -mr-1 size-8 rounded-full text-[18px] opacity-60 hover:opacity-100"
                      aria-label="閉じる"
                    >
                      ×
                    </button>
                  </div>
                  <h2 className="mt-2 text-[24px] font-black">{part.name}</h2>
                  <p className="mt-3 text-[13px] leading-[1.9] opacity-80">{part.body}</p>
                  <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-white/12 pt-4">
                    {part.specs.map(([k, v], i) => (
                      <motion.div key={k} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
                        <dt className="text-[10px] opacity-55">{k}</dt>
                        <dd className="mt-1 font-mono text-[14px]">{v}</dd>
                      </motion.div>
                    ))}
                  </dl>
                </motion.aside>
              )}
            </AnimatePresence>

            {/* 部品の一覧と分解図 */}
            <div className="absolute inset-x-3 bottom-[72px] flex flex-col items-center gap-3" data-fade>
              <p className="font-mono text-[10px] tracking-[0.2em] opacity-50 max-sm:hidden">DRAG 回転 · WHEEL ズーム · 1〜6 部品 · ESC 戻る</p>
              <div className={`pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 p-1.5 ${panel} rounded-full`}>
                {PARTS.map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setSelected(selected === p.key ? null : p.key)}
                    className="relative rounded-full px-3 py-2 text-[12px] font-bold"
                    aria-pressed={selected === p.key}
                  >
                    {selected === p.key && (
                      <motion.span
                        layoutId="orbital-part"
                        className="absolute inset-0 rounded-full bg-[#7fe0ff]"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                    <span className={`relative ${selected === p.key ? "text-[#02040a]" : "opacity-80"}`}>
                      <span className="font-mono opacity-60">{p.no}</span> {p.name.replace(/（.+）/, "")}
                    </span>
                  </button>
                ))}
                <span className="mx-1 h-5 w-px bg-white/20" />
                <button
                  onClick={() => setExploded((v) => !v)}
                  className={`rounded-full px-4 py-2 text-[12px] font-bold transition-colors ${exploded ? "bg-[#eaf2ff] text-[#02040a]" : "bg-white/10"}`}
                  aria-pressed={exploded}
                >
                  分解図
                </button>
              </div>
            </div>
          </>
        )}

        {mode === "shoot" && (
          <motion.aside
            className={`pointer-events-auto absolute top-[150px] right-5 max-h-[calc(100svh-230px)] w-[min(460px,calc(100vw-40px))] overflow-y-auto p-5 sm:right-8 max-md:top-auto max-md:bottom-[72px] max-md:max-h-[calc(100svh-300px)] ${panel}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.5 } }}
          >
            <Survey />
          </motion.aside>
        )}

        {mode === "orbit" && (
          <motion.aside
            className={`pointer-events-auto absolute top-[150px] right-5 w-[min(360px,calc(100vw-40px))] p-6 sm:right-8 max-md:top-auto max-md:bottom-[72px] ${panel}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.5 } }}
          >
            <p className="font-mono text-[12px] text-[#7fe0ff]">ORBIT PLANNER</p>
            <h2 className="mt-2 text-[22px] font-black">高度を決める</h2>
            <label className="mt-5 block">
              <span className="flex items-baseline justify-between text-[12px] opacity-70">
                <span>高度</span>
                <span className="font-mono text-[20px] text-white opacity-100">
                  {altitude}
                  <small className="text-[11px]">km</small>
                </span>
              </span>
              <input
                type="range"
                min={300}
                max={1200}
                step={10}
                value={altitude}
                onChange={(e) => setAltitude(+e.target.value)}
                className="mt-3 w-full accent-[#7fe0ff]"
              />
            </label>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-white/12 pt-4">
              <div>
                <dt className="text-[10px] opacity-55">1周</dt>
                <dd className="mt-1 font-mono text-[18px]">
                  <Num value={T} />
                  <small className="text-[10px]">分</small>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] opacity-55">速さ</dt>
                <dd className="mt-1 font-mono text-[18px]">
                  <Num value={speed(altitude)} digits={2} />
                  <small className="text-[10px]">km/s</small>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] opacity-55">1日に</dt>
                <dd className="mt-1 font-mono text-[18px]">
                  <Num value={1440 / T} />
                  <small className="text-[10px]">周</small>
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[13px] leading-[1.8] opacity-85">{lifetime(altitude)}。</p>
            <p className="mt-1 text-[11px] opacity-50">太陽同期軌道（傾斜角97.4°）· 高度は4倍に誇張して描いています</p>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/12 pt-4">
              <p className="text-[12px] leading-[1.7] opacity-75">
                次の相乗り打ち上げ
                <br />
                <span className="font-mono">2027.03</span> · 残り2枠
              </p>
              <a href="#" onClick={(e) => e.preventDefault()} className="shrink-0 rounded-full bg-[#7fe0ff] px-4 py-2.5 text-[12px] font-bold text-[#02040a]">
                打ち上げを相談する
              </a>
            </div>
            <p className="mt-3 text-[10px] opacity-40">※ 架空の衛星メーカーです</p>
          </motion.aside>
        )}
      </main>
    </MotionConfig>
  );
}
