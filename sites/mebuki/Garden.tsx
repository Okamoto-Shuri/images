"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import { mebukiState } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 画面の1秒を、畑の1日として進める
const DAY = 1;

type Sim = { day: number; grow: number; water: number; light: number; health: number };

function status(s: Sim) {
  if (s.water < 0.15) return { t: "土がからからです。葉がしおれてきました。", bad: true };
  if (s.water > 0.9) return { t: "水が多すぎて、根が息をできません。根腐れに注意。", bad: true };
  if (s.light < 0.2) return { t: "光が足りず、ひょろひょろと伸びています。", bad: true };
  if (s.light > 0.9) return { t: "光が強すぎて、葉先が焼けはじめています。", bad: true };
  if (s.grow >= 1) return { t: "実が真っ赤に熟しました。収穫どきです。", bad: false };
  if (s.grow > 0.6) return { t: "花が咲き、小さな実がつきはじめました。", bad: false };
  if (s.grow > 0.3) return { t: "本葉が増えて、茎がしっかりしてきました。", bad: false };
  return { t: "根が土の中で、水を探して伸びています。", bad: false };
}

// 育ててみる：スクロールではなく、水やりと光の加減で植物が育つ
export default function Garden() {
  const sim = useRef<Sim>({ day: 0, grow: 0.1, water: 0.5, light: 0.6, health: 1 });
  const [view, setView] = useState<Sim>(sim.current);
  const [harvest, setHarvest] = useState(0);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => {
        const p = self.progress;
        mebukiState.care = gsap.utils.clamp(0, 1, Math.min((p - 0.12) / 0.16, (0.88 - p) / 0.16));
      },
      // 節を出たら、ページのほかの場所どおり育ちきった姿に戻す
      onLeave: () => Object.assign(mebukiState, { care: 0, grow: 1, health: 1, water: 0.5 }),
      onLeaveBack: () => Object.assign(mebukiState, { care: 0, grow: 1, health: 1, water: 0.5 }),
    });

    let acc = 0;
    const tick = (_t: number, dtMs: number) => {
      if (mebukiState.care < 0.5) return;
      const s = sim.current;
      const dt = Math.min(dtMs / 1000, 0.1) / DAY;
      // 水は日ごとに減る。光が強いほど早く乾く
      s.water = Math.max(0, s.water - dt * (0.025 + s.light * 0.03));
      const ok = s.water >= 0.15 && s.water <= 0.9 && s.light >= 0.2 && s.light <= 0.9;
      s.health = gsap.utils.clamp(0, 1, s.health + dt * (ok ? 0.3 : -0.12));
      if (s.grow < 1) s.grow = Math.min(1, s.grow + dt * 0.04 * s.health * Math.min(1, s.light / 0.55));
      s.day += dt;
      Object.assign(mebukiState, { grow: s.grow, water: s.water, light: s.light, health: s.health });
      // 表示は10回に1回くらいで十分
      acc += dtMs;
      if (acc > 150) {
        acc = 0;
        setView({ ...s });
      }
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
    };
  }, []);

  const water = () => {
    sim.current.water = Math.min(1, sim.current.water + 0.25);
    mebukiState.rain = 1;
    setView({ ...sim.current });
  };

  const reap = () => {
    setHarvest((n) => n + 6 + Math.round(sim.current.health * 6));
    Object.assign(sim.current, { day: 0, grow: 0.1, health: 1 });
    mebukiState.grow = 0.1;
    setView({ ...sim.current });
  };

  const st = status(view);
  const hours = Math.round(view.light * 16);

  return (
    <section ref={section} className="relative h-[280svh]" data-garden>
      <div className="pointer-events-none sticky top-0 flex h-svh items-center px-[7vw] max-md:items-end max-md:pb-16">
        <div className="pointer-events-auto w-[min(100%,400px)] rounded-[24px] border border-[#23301f]/10 bg-[#f3efe4]/88 p-7 backdrop-blur-[12px]">
          <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#4d8a3a] uppercase">Grow it yourself</p>
          <h2 className="mt-2 text-[clamp(24px,2.4vw,32px)] leading-[1.4] font-bold">こんどは、あなたが育てる。</h2>
          <p className="mt-2 text-[13px] leading-[1.8] text-[#23301f]/70">1秒が1日。水やりと光の加減だけで、種から実まで育ててみてください。</p>

          <div className="mt-5 flex items-baseline justify-between">
            <span className="text-[13px] text-[#23301f]/60">種まきから</span>
            <strong className="font-grotesk text-[36px] leading-none tabular-nums">
              {Math.floor(view.day)}
              <small className="ml-1 font-jp text-[13px]">日目</small>
            </strong>
          </div>

          <div className="mt-4 grid grid-cols-[48px_1fr_auto] items-center gap-3 text-[13px]">
            <span>水分</span>
            <div className="h-2 overflow-hidden rounded-full bg-[#23301f]/10">
              <div className={`h-full rounded-full ${view.water < 0.15 || view.water > 0.9 ? "bg-[#e2432f]" : "bg-[#5aa6d6]"}`} style={{ width: `${view.water * 100}%` }} />
            </div>
            <button onClick={water} className="rounded-full bg-[#5aa6d6] px-3 py-1.5 text-[12px] font-bold text-white">
              水をやる
            </button>
            <span>光</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={view.light}
              onChange={(e) => {
                sim.current.light = Number(e.target.value);
                setView({ ...sim.current });
              }}
              className="accent-[#e89ad0]"
              aria-label="育成ライトの点灯時間"
            />
            <span className="text-right whitespace-nowrap tabular-nums">{hours}時間/日</span>
            <span>元気</span>
            <div className="h-2 overflow-hidden rounded-full bg-[#23301f]/10">
              <div className="h-full rounded-full bg-[#4d8a3a]" style={{ width: `${view.health * 100}%` }} />
            </div>
            <span className="text-right tabular-nums">{Math.round(view.health * 100)}%</span>
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={st.t}
              className={`mt-5 rounded-xl px-4 py-3 text-[14px] leading-[1.7] font-bold ${st.bad ? "bg-[#e2432f]/10 text-[#b3321f]" : "bg-[#4d8a3a]/10 text-[#2f5d24]"}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {st.t}
            </motion.p>
          </AnimatePresence>

          <div className="mt-4 flex items-center justify-between">
            <button onClick={reap} disabled={view.grow < 1} className="rounded-full bg-[#e2432f] px-5 py-2.5 text-[13px] font-bold text-white disabled:opacity-30">
              収穫する
            </button>
            <span className="text-[13px]">
              収穫したトマト <b className="font-grotesk text-[20px] text-[#e2432f]">{harvest}</b> 個
            </span>
          </div>
          <p className="mt-3 text-[11px] leading-[1.7] text-[#23301f]/50">芽吹の農場では、この加減を AI が10分ごとに調整しています。</p>
        </div>
      </div>
    </section>
  );
}
