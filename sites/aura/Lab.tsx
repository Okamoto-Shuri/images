"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { auraState } from "./state";

export type Drop = { en: string; jp: string; tone: string };

/** 製品を肌（3Dのオブジェ）に落とす。dir はオブジェの中心から見た落ちた向き */
export function applyDrop(p: Drop, dir = { x: 0, y: 1 }) {
  auraState.moisture = Math.min(1, auraState.moisture + 0.3);
  auraState.tone = p.tone;
  auraState.dropDir = dir;
  auraState.drops++;
}

const STATUS = [
  { max: 0.3, t: "午後3時、空調の効いたオフィス。肌がつっぱっています。" },
  { max: 0.6, t: "少しずつ、やわらかさが戻ってきました。" },
  { max: 0.85, t: "ふっくら。光をはね返すくらい、うるおっています。" },
  { max: 1.01, t: "満ちています。触れると、ぷるんと揺れます。" },
];

// 最初の画面。中央の 3D のオブジェが「肌」で、製品のしずくをドラッグして落とすとうるおう
export default function Lab({ drops }: { drops: Drop[] }) {
  const meter = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState(0);
  const [splash, setSplash] = useState<{ x: number; y: number; tone: string; id: number } | null>(null);
  const [hot, setHot] = useState(false);

  // 水分は時間とともに少しずつ抜けていく。表示は React を通さず毎フレーム書き換える
  useEffect(() => {
    let last = -1;
    const tick = (_t: number, dtMs: number) => {
      auraState.moisture = Math.max(0.12, auraState.moisture - (dtMs / 1000) * 0.008);
      const m = auraState.moisture;
      if (meter.current) meter.current.textContent = String(Math.round(m * 100));
      if (bar.current) bar.current.style.transform = `scaleY(${m})`;
      const s = STATUS.findIndex((x) => m < x.max);
      if (s !== last) {
        last = s;
        setStatus(s);
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  const hit = (x: number, y: number) => {
    const s = auraState.screen;
    return Math.hypot(x - s.x, y - s.y) < s.r * 1.15;
  };

  const drop = (p: Drop, x: number, y: number) => {
    const s = auraState.screen;
    const dx = (x - s.x) / Math.max(s.r, 1);
    const dy = -(y - s.y) / Math.max(s.r, 1);
    applyDrop(p, { x: dx, y: dy });
    setSplash({ x, y, tone: p.tone, id: Date.now() });
  };

  return (
    <section className="relative h-svh overflow-hidden" data-lab>
      <div className="pointer-events-none absolute top-[14vh] left-[7vw] max-w-[40vw] max-md:max-w-[80vw]">
        <p className="font-grotesk text-[12px] tracking-[0.3em] opacity-60">AURA — スキンケア</p>
        <h1 className="mt-5 text-[clamp(44px,6vw,110px)] leading-[1.15] font-medium tracking-[-0.02em]" data-title data-intro>
          呼吸する、
          <br />
          <span className="text-[#c86b92]">肌へ。</span>
        </h1>
        <p className="mt-6 text-[15px] leading-loose" data-hero-sub>
          まんなかの球が、いまのあなたの肌です。
          <br />
          触れると、へこむ。しずくを落とすと、うるおう。
        </p>
      </div>

      {/* 水分計 */}
      <div className="pointer-events-none absolute top-[16vh] right-[6vw] flex items-end gap-4 max-md:top-auto max-md:bottom-[31vh]" data-hero-sub>
        <div className="text-right">
          <p className="font-grotesk text-[11px] tracking-[0.3em] opacity-60">MOISTURE</p>
          <p className="font-grotesk text-[clamp(56px,6vw,96px)] leading-none font-light tabular-nums">
            <span ref={meter}>18</span>
            <small className="text-[0.35em]">%</small>
          </p>
          <AnimatePresence mode="wait">
            <motion.p
              key={status}
              className="mt-2 max-w-[220px] text-[13px] leading-[1.8] max-md:hidden"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              {STATUS[Math.max(0, status)].t}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="relative h-[180px] w-2 overflow-hidden rounded-full bg-[rgba(58,42,47,0.12)]">
          <span ref={bar} className="absolute inset-0 origin-bottom rounded-full bg-[linear-gradient(to_top,#f4a9c6,#a9cdfd)]" />
        </div>
      </div>

      {/* しずく：ドラッグして球に落とす。タップでも使える */}
      <div className="absolute inset-x-0 bottom-[11vh] flex flex-col items-center gap-4" data-hero-sub>
        <p className={`text-[12px] tracking-[0.2em] transition-opacity ${hot ? "opacity-100" : "opacity-60"}`}>
          {hot ? "そのまま、球の上で離して" : "しずくをドラッグして、肌にのせる"}
        </p>
        <div className="flex gap-6">
          {drops.map((p) => (
            <motion.button
              key={p.en}
              drag
              dragSnapToOrigin
              dragElastic={1}
              whileDrag={{ scale: 1.25, zIndex: 20 }}
              whileHover={{ y: -4 }}
              onDrag={(_, info) => setHot(hit(info.point.x, info.point.y - window.scrollY))}
              onDragEnd={(_, info) => {
                setHot(false);
                const x = info.point.x;
                const y = info.point.y - window.scrollY;
                if (hit(x, y)) drop(p, x, y);
              }}
              onDoubleClick={() => drop(p, auraState.screen.x, auraState.screen.y - auraState.screen.r * 0.8)}
              className="group flex cursor-grab touch-none flex-col items-center gap-2 active:cursor-grabbing"
              aria-label={`${p.jp}を肌にのせる`}
            >
              <span
                className="block size-12 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-white shadow-[0_12px_24px_-8px_var(--tone),inset_-4px_-6px_10px_rgba(255,255,255,0.8),inset_4px_4px_8px_rgba(0,0,0,0.05)]"
                style={{ background: `radial-gradient(circle at 35% 30%, #fff, ${p.tone} 70%)`, "--tone": p.tone } as React.CSSProperties}
              />
              <span className="text-[12px] font-bold">{p.jp}</span>
            </motion.button>
          ))}
        </div>
        <p className="text-[11px] opacity-50">ダブルクリック（タップ2回）でも落とせます</p>
      </div>

      <AnimatePresence>
        {splash && (
          <motion.span
            key={splash.id}
            className="pointer-events-none fixed z-10 size-10 -translate-1/2 rounded-full border-2"
            style={{ left: splash.x, top: splash.y, borderColor: splash.tone }}
            initial={{ scale: 0.3, opacity: 1 }}
            animate={{ scale: 5, opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            onAnimationComplete={() => setSplash(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
