"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { charsIn } from "@/lib/anim";
import { LENSES, SCORE_BEFORE, SPOTS, sukashiState, type Lens } from "./state";
import Quake from "./Quake";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const yen = (n: number) => `¥${n.toLocaleString()}`;
// 耐震評点の目安（1.0 以上で「一応倒壊しない」、1.5 以上で「倒壊しない」）
const scoreLabel = (s: number) => (s >= 1.5 ? "倒壊しない" : s >= 1.0 ? "一応倒壊しない" : s >= 0.7 ? "倒壊する可能性がある" : "倒壊する可能性が高い");

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const markers = useRef<(HTMLButtonElement | null)[]>([]);
  const [lens, setLens] = useState<Lens>("structure");
  const [azimuth, setAzimuth] = useState(0.35);
  const [found, setFound] = useState<string[]>([]);
  const [radius, setRadius] = useState(130);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    sukashiState.ring = ring.current;
    document.body.style.cursor = "crosshair";
    const m = () => {
      const r = window.innerWidth < 700 ? 95 : 130;
      sukashiState.radius = r;
      setRadius(r);
    };
    m();
    window.addEventListener("resize", m);
    // 不具合の印は、Scene が毎フレーム計算する画面上の位置へ動かす
    let raf = 0;
    const tick = () => {
      sukashiState.spots.forEach((s, i) => {
        const el = markers.current[i];
        if (!el) return;
        el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
        el.style.opacity = s.inLens ? "1" : "0";
        el.style.pointerEvents = s.inLens ? "auto" : "none";
        // レンズの外にある印は、読み上げとキーボード操作の対象からも外す
        el.tabIndex = s.inLens ? 0 : -1;
        el.setAttribute("aria-hidden", String(!s.inLens));
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", m);
      sukashiState.ring = null;
      document.body.style.cursor = "";
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setAzimuth((a) => a - Math.PI / 2);
      if (e.key === "ArrowRight") setAzimuth((a) => a + Math.PI / 2);
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= LENSES.length) setLens(LENSES[n - 1].key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useGSAP(
    () => {
      charsIn("[data-title]", { stagger: 0.05, delay: 0.3 });
      gsap.from("[data-fade]", { opacity: 0, y: 16, stagger: 0.1, delay: 0.8 });
      gsap.from(ring.current, { scale: 0, duration: 1.2, ease: "elastic.out(1, 0.6)", delay: 0.6 });
    },
    { scope: root },
  );

  const items = SPOTS.filter((s) => found.includes(s.id));
  const total = items.reduce((a, s) => a + s.cost, 0);
  const after = Math.min(1.6, SCORE_BEFORE + items.reduce((a, s) => a + (s.score ?? 0), 0));
  // 構造の直しが入ると、耐震改修の補助金（工事費の8割、上限100万円）が使える想定
  const aid = items.some((s) => s.score) ? Math.min(1000000, Math.round(items.filter((s) => s.score).reduce((a, s) => a + s.cost, 0) * 0.8)) : 0;
  const current = LENSES.find((l) => l.key === lens)!;

  return (
    <MotionConfig reducedMotion="user">
      <Scene lens={lens} azimuth={azimuth} />
      <SiteChrome slug="sukashi" tone="light" />
      <main ref={root} className="pointer-events-none fixed inset-0 z-1 font-jp text-[#1f2328]">
        {/* レンズの縁 */}
        <div ref={ring} className="absolute top-0 left-0 rounded-full" style={{ width: radius * 2, height: radius * 2 }}>
          <div className="absolute inset-0 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_20px_60px_rgba(0,0,0,0.35),inset_0_0_40px_rgba(120,180,255,0.35)]" />
          {[0, 90, 180, 270].map((d) => (
            <span
              key={d}
              className="absolute top-1/2 left-1/2 h-3 w-0.5 bg-white"
              style={{ transform: `rotate(${d}deg) translateY(-${radius - 8}px)`, transformOrigin: "0 0" }}
            />
          ))}
          <span className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-white" />
          <AnimatePresence mode="wait">
            <motion.span
              key={lens}
              className="absolute -top-8 left-1/2 -translate-x-1/2 rounded-full bg-[#1f2328] px-3 py-1 font-grotesk text-[10px] font-bold tracking-[0.2em] whitespace-nowrap text-white"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              {current.en} · {current.name}
            </motion.span>
          </AnimatePresence>
        </div>

        {/* 不具合の印（レンズの中に入ったときだけ見える） */}
        {SPOTS.map((s, i) => {
          const done = found.includes(s.id);
          return (
            <button
              key={s.id}
              ref={(el) => {
                markers.current[i] = el;
              }}
              onClick={() => !done && setFound((f) => [...f, s.id])}
              className="group absolute top-0 left-0 cursor-pointer opacity-0 transition-opacity duration-200"
              aria-label={s.name}
            >
              <span
                className={`relative grid size-9 place-items-center rounded-full text-[15px] font-black ${done ? "bg-[#37c47a] text-white" : "bg-[#ff4a2a] text-white"}`}
              >
                {!done && <span className="absolute inset-0 animate-ping rounded-full bg-[#ff4a2a]/60" />}
                <span className="relative">{done ? "✓" : "!"}</span>
              </span>
              <span className="absolute top-1/2 left-11 -translate-y-1/2 rounded-full bg-white px-3 py-1.5 text-[12px] font-bold whitespace-nowrap shadow-lg">
                {done ? "診断書に追加済み" : `${s.name} — クリックで記録`}
              </span>
            </button>
          );
        })}

        <div className="absolute top-[86px] left-5 max-w-[380px] sm:left-8">
          <p className="font-grotesk text-[11px] font-bold tracking-[0.3em] text-[#2a6cff]" data-fade>
            SUKASHI — RENOVATION DIAGNOSIS
          </p>
          <h1 className="mt-3 font-mincho text-[clamp(30px,3.4vw,46px)] leading-[1.35] font-extrabold" data-title data-intro>
            <span className="whitespace-nowrap">見えないところを、</span>
            <br />
            見て直す。
          </h1>
          <p className="mt-4 text-[13px] leading-[1.9] opacity-75 max-sm:hidden" data-fade>
            築45年の家を、壁の中まで透かして診断します。マウスがレンズです。赤い印を見つけたら、クリックして記録してください。
          </p>
        </div>

        {/* 診断書 */}
        <aside
          className="pointer-events-auto absolute top-[86px] right-4 w-[min(340px,calc(100vw-32px))] rounded-[22px] bg-white/88 p-5 shadow-[0_24px_60px_rgba(20,30,40,0.18)] backdrop-blur-[14px] sm:right-6 max-md:top-auto max-md:bottom-[150px] max-md:max-h-[36svh] max-md:overflow-y-auto"
          data-fade
        >
          {/* スマホでは見出しだけ出しておき、押すと中身を開く */}
          <button
            onClick={() => setSheet((v) => !v)}
            className="flex w-full items-baseline justify-between text-left md:pointer-events-none"
            aria-expanded={sheet}
          >
            <h2 className="font-mincho text-[20px] font-extrabold">
              診断書<span className="ml-2 text-[11px] font-normal opacity-50 md:hidden">{sheet ? "閉じる" : "ひらく"}</span>
            </h2>
            <p className="font-grotesk text-[12px] font-bold tabular-nums">
              {found.length} / {SPOTS.length} か所 · 評点 {after.toFixed(2)}
            </p>
          </button>
          <div className={sheet ? "" : "max-md:hidden"}>
            <div className="mt-4">
              <p className="text-[11px] opacity-60">耐震評点</p>
              <div className="mt-1 flex items-end gap-3 font-grotesk">
                <span className="text-[26px] font-bold tabular-nums">{SCORE_BEFORE.toFixed(2)}</span>
                <span className="pb-1.5 opacity-50">→</span>
                <motion.span key={after} className="text-[26px] font-bold text-[#2a6cff] tabular-nums" initial={{ scale: 1.25 }} animate={{ scale: 1 }}>
                  {after.toFixed(2)}
                </motion.span>
              </div>
              <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-[#1f2328]/8">
                <div className="absolute inset-y-0 left-0 bg-[#ff4a2a]/40" style={{ width: `${(SCORE_BEFORE / 1.6) * 100}%` }} />
                <motion.div
                  className="absolute inset-y-0 left-0 bg-[#2a6cff]"
                  animate={{ width: `${(after / 1.6) * 100}%` }}
                  transition={{ type: "spring", stiffness: 120, damping: 20 }}
                />
                <span className="absolute inset-y-0 w-px bg-[#1f2328]" style={{ left: `${(1 / 1.6) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-[11px] opacity-65">直したあと：{scoreLabel(after)}</p>
            </div>
            <ul className="mt-4 flex flex-col gap-1.5 border-t border-[#1f2328]/10 pt-3">
              <AnimatePresence initial={false}>
                {items.length === 0 && (
                  <motion.li key="empty" className="text-[12px] opacity-55" exit={{ opacity: 0, height: 0 }}>
                    まだ何も見つかっていません
                  </motion.li>
                )}
                {items.map((s) => (
                  <motion.li
                    key={s.id}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start justify-between gap-3 text-[12px]"
                  >
                    <span>
                      <span className="mr-1.5 rounded bg-[#1f2328]/8 px-1.5 py-0.5 text-[10px]">{LENSES.find((l) => l.key === s.lens)!.name}</span>
                      {s.name}
                    </span>
                    <span className="shrink-0 font-grotesk font-bold">{yen(s.cost)}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {items.length > 0 && (
              <div className="mt-3 border-t border-[#1f2328]/10 pt-3 text-[12px]">
                <div className="flex justify-between">
                  <span className="opacity-65">工事費の目安</span>
                  <span className="font-grotesk font-bold">{yen(total)}</span>
                </div>
                {aid > 0 && (
                  <div className="mt-1 flex justify-between text-[#2a6cff]">
                    <span>耐震改修の補助金</span>
                    <span className="font-grotesk font-bold">−{yen(aid)}</span>
                  </div>
                )}
                <div className="mt-2 flex justify-between text-[15px]">
                  <span className="font-bold">実質負担</span>
                  <span className="font-grotesk font-bold">{yen(total - aid)}</span>
                </div>
              </div>
            )}
            <div className="mt-4 flex justify-center">
              <Magnetic>
                <a href="#" onClick={(e) => e.preventDefault()} className="block rounded-full bg-[#1f2328] px-6 py-3 text-[13px] font-bold text-white">
                  本物の家を診断してもらう
                </a>
              </Magnetic>
            </div>
            <p className="mt-3 text-center text-[10px] opacity-45">※ 架空のリフォーム会社です</p>
          </div>
        </aside>

        {/* レンズの切り替えと、家の向き */}
        <div className="pointer-events-auto absolute inset-x-3 bottom-[70px] flex flex-col items-center gap-2" data-fade>
          <AnimatePresence mode="wait">
            <motion.p
              key={lens}
              className="rounded-full bg-white/80 px-3 py-1 text-[12px] backdrop-blur"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {current.body}
            </motion.p>
          </AnimatePresence>
          <div className="flex items-center gap-2 rounded-full bg-white/85 p-1.5 shadow-[0_12px_30px_rgba(20,30,40,0.15)] backdrop-blur-[12px]">
            <button
              onClick={() => setAzimuth((a) => a - Math.PI / 2)}
              className="grid size-10 place-items-center rounded-full hover:bg-[#1f2328]/6"
              aria-label="左へ回る"
            >
              ◀
            </button>
            {LENSES.map((l, i) => (
              <button
                key={l.key}
                onClick={() => setLens(l.key)}
                className="relative rounded-full px-5 py-2.5 text-[13px] font-bold"
                aria-pressed={lens === l.key}
              >
                {lens === l.key && (
                  <motion.span
                    layoutId="sukashi-lens"
                    className="absolute inset-0 rounded-full bg-[#1f2328]"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <span className={`relative ${lens === l.key ? "text-white" : ""}`}>
                  {l.name}
                  <span className="ml-1 font-grotesk text-[10px] opacity-50">{i + 1}</span>
                </span>
              </button>
            ))}
            <button
              onClick={() => setAzimuth((a) => a + Math.PI / 2)}
              className="grid size-10 place-items-center rounded-full hover:bg-[#1f2328]/6"
              aria-label="右へ回る"
            >
              ▶
            </button>
            <Quake before={SCORE_BEFORE} after={after} fixed={items.filter((x) => x.score).length} />
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
