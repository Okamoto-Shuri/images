"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import { formState } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 3秒かけて下ろし、1秒で上げる。筋肉に効かせるための、基本のテンポ
const DOWN = 3;
const UP = 1;
const DEPTH = 100;

type Rep = { down: number; knee: number };

function grade(r: Rep) {
  const tempo = Math.abs(r.down - DOWN) <= 0.6;
  const deep = r.knee <= DEPTH;
  if (tempo && deep) return { mark: "◎", t: "完璧なテンポと深さ" };
  if (deep) return { mark: "○", t: r.down < DOWN ? "深さはOK。もっとゆっくり下ろして" : "深さはOK。少しゆっくりすぎます" };
  if (tempo) return { mark: "△", t: "テンポはOK。もう少し深く" };
  return { mark: "×", t: "浅くて、速すぎます" };
}

// テンポで鍛える：ボタン（スペース）を押しているあいだ、ワイヤーフレームの人がしゃがむ。3秒かけて深く下ろせたら合格
export default function Coach() {
  const section = useRef<HTMLElement>(null);
  const held = useRef(false);
  const rep = useRef({ active: false, t0: 0, down: 0, knee: 180 });
  const bar = useRef<HTMLDivElement>(null);
  const [holding, setHolding] = useState(false);
  const [reps, setReps] = useState<Rep[]>([]);
  const [active, setActive] = useState(false);

  useEffect(() => {
    let prevEx = formState.exercise;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top 60%",
      end: "bottom 40%",
      onToggle: (self) => {
        setActive(self.isActive);
        if (self.isActive) {
          prevEx = formState.exercise;
          formState.exercise = 0;
          formState.manual = 0;
        } else {
          formState.manual = -1;
          formState.exercise = prevEx;
        }
      },
    });
    const tick = (_t: number, dtMs: number) => {
      if (formState.manual < 0) return;
      const dt = Math.min(dtMs / 1000, 0.1);
      const r = rep.current;
      // 押しているあいだは下へ、離すと上へ。最深部（1）で止まる
      formState.manual = gsap.utils.clamp(0, 1, formState.manual + (held.current ? dt / DOWN : -dt / UP));
      if (held.current && !r.active) Object.assign(r, { active: true, t0: performance.now(), down: 0, knee: 180 });
      if (r.active) {
        r.knee = Math.min(r.knee, formState.angles.knee);
        if (held.current) r.down = (performance.now() - r.t0) / 1000;
        if (!held.current && formState.manual <= 0.02) {
          r.active = false;
          setReps((list) => [{ down: r.down, knee: r.knee }, ...list].slice(0, 6));
        }
      }
      // 理想のテンポとくらべる目盛り：押しはじめてからの時間
      if (bar.current) bar.current.style.width = `${Math.min(1, (r.active && held.current ? r.down : 0) / (DOWN * 1.5)) * 100}%`;
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
      formState.manual = -1;
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      held.current = true;
      setHolding(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      held.current = false;
      setHolding(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [active]);

  const set = (on: boolean) => {
    held.current = on;
    setHolding(on);
  };

  const perfect = reps.filter((r) => grade(r).mark === "◎").length;

  return (
    <section ref={section} className="relative h-[200svh]" data-coach>
      <div className="sticky top-0 flex h-svh items-center px-[7vw] max-md:items-end max-md:pb-16">
        <div className="w-[min(100%,440px)] rounded-[22px] border border-white/10 bg-[#0a0a0a]/80 p-7 backdrop-blur-[10px]">
          <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#c6ff3d]">TEMPO TRAINING</p>
          <h2 className="mt-2 text-[clamp(24px,2.6vw,34px)] leading-[1.35] font-bold">3秒で下ろして、1秒で上げる。</h2>
          <p className="mt-2 text-[13px] leading-[1.8] opacity-70">
            ボタン（またはスペースキー）を押しているあいだ、隣の人がしゃがみます。3秒かけて、膝が{DEPTH}°より深くなるまで。離すと立ち上がります。
          </p>

          <div className="relative mt-5 h-3 overflow-hidden rounded-full bg-white/10">
            <div ref={bar} className="h-full rounded-full bg-[#c6ff3d]" style={{ width: "0%" }} />
            {/* 3秒の位置 */}
            <span className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${(1 / 1.5) * 100}%` }} />
          </div>
          <p className="mt-1 flex justify-between text-[11px] opacity-50">
            <span>0秒</span>
            <span className="mr-[28%]">3秒</span>
          </p>

          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              set(true);
            }}
            onPointerUp={() => set(false)}
            onPointerCancel={() => set(false)}
            onContextMenu={(e) => e.preventDefault()}
            className={`mt-5 w-full touch-none rounded-2xl py-5 text-[16px] font-bold transition-colors select-none ${holding ? "bg-[#c6ff3d] text-[#0a0a0a]" : "border-2 border-[#c6ff3d] text-[#c6ff3d]"}`}
          >
            {holding ? "しゃがんでいます…" : "押しているあいだ しゃがむ"}
          </button>

          <ul className="mt-5 flex min-h-[9em] flex-col gap-1.5">
            <AnimatePresence initial={false}>
              {reps.map((r, i) => {
                const g = grade(r);
                return (
                  <motion.li
                    key={reps.length - i}
                    className="grid grid-cols-[28px_1fr_auto] items-baseline gap-2 text-[13px]"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1 - i * 0.12, x: 0 }}
                  >
                    <span className={`text-[18px] ${g.mark === "◎" ? "text-[#c6ff3d]" : ""}`}>{g.mark}</span>
                    <span>{g.t}</span>
                    <span className="font-grotesk tabular-nums opacity-60">
                      {r.down.toFixed(1)}秒 · {Math.round(r.knee)}°
                    </span>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          <p className="mt-3 border-t border-white/10 pt-3 text-[13px]">
            ◎ の回数 <b className="font-grotesk text-[20px] text-[#c6ff3d]">{perfect}</b> / {reps.length}
          </p>
        </div>
      </div>
    </section>
  );
}
