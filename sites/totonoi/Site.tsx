"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp } from "@/lib/anim";
import { PHASES, totonoiState } from "./state";
import Body from "./Body";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// 時間帯ごとの混み具合（0〜1）。平日と週末で分ける
const CROWD = {
  weekday: [0.2, 0.25, 0.3, 0.35, 0.3, 0.3, 0.4, 0.55, 0.75, 0.9, 0.85, 0.7, 0.5, 0.3],
  weekend: [0.5, 0.65, 0.8, 0.9, 0.95, 0.9, 0.85, 0.8, 0.8, 0.75, 0.65, 0.5, 0.35, 0.2],
};
const OPEN = 10;

const PRICES = [
  { name: "入浴", price: 520, note: "大人（中学生以上）" },
  { name: "サウナ", price: 400, note: "入浴料に追加 · タオル付き" },
  { name: "ととのい回数券", price: 8200, note: "サウナ込み 10回分" },
];

const FAQ = [
  { q: "サウナは初めてです。どう入ればいいですか？", a: "サウナ6〜8分、水風呂1分、外気浴7分を1セットに、2〜3セットがおすすめです。下のタイマーをお使いください。" },
  { q: "ロウリュは自分でしてもいいですか？", a: "毎時0分と30分に、スタッフがロウリュを行います。セルフロウリュは、21時以降の空いている時間に限り可能です。" },
  { q: "水風呂が苦手です。", a: "無理に入らなくて大丈夫です。手足に水をかけるだけでも、十分に気持ちよくなれます。" },
  { q: "タオルは借りられますか？", a: "サウナ料金にバスタオルとフェイスタオルが含まれています。入浴のみの方は1枚100円です。" },
];

const eyebrow = "font-grotesk text-[12px] font-bold tracking-[0.3em]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,58px)] leading-[1.45] font-semibold";
const panel = "rounded-[20px] border border-white/12 bg-black/35 backdrop-blur-[14px]";

type Timer = { sauna: number; water: number; rest: number; sets: number };

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(0);
  const [temp, setTemp] = useState<number>(PHASES[0].temp);
  const [loyly, setLoyly] = useState(0);
  const [cfg, setCfg] = useState<Timer>({ sauna: 8, water: 1, rest: 7, sets: 3 });
  const [running, setRunning] = useState(false);
  const [fast, setFast] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [now, setNow] = useState<{ hour: number; weekend: boolean } | null>(null);

  useEffect(() => {
    const d = new Date();
    setNow({ hour: d.getHours(), weekend: d.getDay() === 0 || d.getDay() === 6 });
  }, []);

  // タイマー。早送りのときは1秒で30秒進む
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const t = performance.now();
      setElapsed((e) => e + ((t - last) / 1000) * (fast ? 30 : 1));
      last = t;
    }, 100);
    return () => window.clearInterval(id);
  }, [running, fast]);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.07, duration: 1.2, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // 1セットのセクションで、サウナ → 水風呂 → 外気浴と移っていく
      totonoiState.phase = 0;
      ScrollTrigger.create({
        trigger: "[data-cycle]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const p = self.progress * 2;
          totonoiState.phase = p;
          const i = Math.min(2, Math.floor(p + 0.3));
          setPhase(i);
          // 段階の終わりぎわで、次の温度へ移っていく
          const k = gsap.utils.clamp(0, 1, (p - Math.floor(p) - 0.7) / 0.3);
          const a = PHASES[Math.min(2, Math.floor(p))].temp;
          const b = PHASES[Math.min(2, Math.floor(p) + 1)].temp;
          setTemp(Math.round(a + (b - a) * k));
        },
        onLeaveBack: () => (totonoiState.phase = 0),
      });

      fadeUp("[data-timer] > *", q("[data-timer]"), { stagger: 0.08 });
      fadeUp("[data-crowd] > *", q("[data-crowd]"), { stagger: 0.08 });
      fadeUp("[data-price]", q("[data-prices]"), { stagger: 0.08 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const doLoyly = () => {
    totonoiState.loyly++;
    setLoyly((n) => n + 1);
    setTemp((t) => t + 4);
  };

  // タイマーの中で、いまどのセットのどの段階か
  const setLen = (cfg.sauna + cfg.water + cfg.rest) * 60;
  const total = setLen * cfg.sets;
  const done = elapsed >= total;
  const inSet = elapsed % setLen;
  const setNo = Math.min(cfg.sets, Math.floor(elapsed / setLen) + 1);
  const bounds = [cfg.sauna * 60, (cfg.sauna + cfg.water) * 60, setLen];
  const tp = done ? 2 : bounds.findIndex((b) => inSet < b);
  const left = done ? 0 : bounds[tp] - inSet;
  const phaseLen = [cfg.sauna, cfg.water, cfg.rest][tp] * 60;

  // タイマーが動いている間は、背景の景色もタイマーの段階に合わせる
  useEffect(() => {
    if (running) totonoiState.phase = tp;
  }, [running, tp]);
  useEffect(() => {
    if (done) setRunning(false);
  }, [done]);

  const crowd = now ? CROWD[now.weekend ? "weekend" : "weekday"] : CROWD.weekday;
  const cur = PHASES[phase];

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="totonoi" />
      <main ref={root} className="relative z-1 font-jp text-[#fbf3ea]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={`${eyebrow} text-[#ff7a3d]`}>TOTONOI-YU — SENTO & SAUNA</p>
          <h1 className="font-mincho text-[clamp(44px,7.4vw,124px)] leading-[1.3] font-extrabold" data-title data-intro>
            熱と、冷たさと、
            <br />
            そよ風と。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] opacity-85" data-hero-sub>
            <p>ととのい湯は、昭和27年から続く町の銭湯です。3代目が屋上に外気浴のテラスをつくり、サウナの店になりました。</p>
            <Magnetic className="self-start">
              <a href="#timer" className="block rounded-full bg-[#ff7a3d] px-[34px] py-[18px] font-bold text-[#1a0f0a]">
                ととのいタイマー
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="relative h-[480svh]" data-cycle>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className="w-[min(100%,440px)]">
              <ol className="flex gap-2">
                {PHASES.map((p, i) => (
                  <li key={p.key} className="flex-1">
                    <span className="block h-1 rounded-full transition-colors duration-500" style={{ background: i <= phase ? p.color : "rgba(255,255,255,0.15)" }} />
                    <span className={`mt-2 block text-[12px] transition-opacity ${i === phase ? "opacity-100" : "opacity-45"}`}>{p.name}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-10 font-grotesk text-[clamp(72px,10vw,140px)] leading-none font-light tabular-nums" style={{ color: cur.color }}>
                {temp}
                <small className="text-[0.35em]">℃</small>
              </p>
              <AnimatePresence mode="wait">
                <motion.div key={cur.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.45 }}>
                  <p className="mt-4 font-serif text-[16px] italic opacity-75">
                    {cur.en} · {cur.minutes}分
                  </p>
                  <h2 className="mt-1 font-mincho text-[clamp(30px,3.6vw,46px)] font-semibold">{cur.name}</h2>
                  <p className="mt-4 leading-[2] opacity-85">{cur.body}</p>
                  {cur.key === "sauna" && (
                    <motion.button
                      onClick={doLoyly}
                      whileTap={{ scale: 0.92 }}
                      className="mt-6 rounded-full border border-[#ff7a3d] px-6 py-3 font-bold text-[#ff7a3d] transition-colors hover:bg-[#ff7a3d] hover:text-[#1a0f0a]"
                    >
                      ロウリュする{loyly > 0 && ` ×${loyly}`}
                    </motion.button>
                  )}
                  {cur.key === "water" && <p className="mt-6 text-[13px] opacity-65">マウスを動かすと、水面に波紋が広がります</p>}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <Body />

        <section id="timer" className="px-[7vw] py-[14vh]">
          <div className={`mx-auto grid max-w-[1000px] gap-10 p-[clamp(22px,4vw,48px)] md:grid-cols-2 ${panel}`} data-timer>
            <div className="flex flex-col gap-5">
              <div>
                <p className={`${eyebrow} text-[#6ec6ff]`}>TOTONOI TIMER</p>
                <h2 className={`${h2} whitespace-nowrap`}>ととのいタイマー</h2>
              </div>
              {(
                [
                  ["sauna", "サウナ", 5, 12],
                  ["water", "水風呂", 1, 3],
                  ["rest", "外気浴", 3, 12],
                  ["sets", "セット数", 1, 4],
                ] as const
              ).map(([k, label, min, max]) => (
                <div key={k} className="flex items-center justify-between">
                  <span className="text-[14px]">{label}</span>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => (setCfg((c) => ({ ...c, [k]: Math.max(min, c[k] - 1) })), setElapsed(0))}
                      disabled={running || cfg[k] <= min}
                      className="size-9 rounded-full border border-white/20 disabled:opacity-30"
                      aria-label={`${label}を減らす`}
                    >
                      −
                    </button>
                    <span className="w-14 text-center font-grotesk text-[20px]">
                      {cfg[k]}
                      <small className="text-[12px] opacity-60">{k === "sets" ? "回" : "分"}</small>
                    </span>
                    <button
                      onClick={() => (setCfg((c) => ({ ...c, [k]: Math.min(max, c[k] + 1) })), setElapsed(0))}
                      disabled={running || cfg[k] >= max}
                      className="size-9 rounded-full border border-white/20 disabled:opacity-30"
                      aria-label={`${label}を増やす`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
              <label className="flex cursor-pointer items-center gap-2 text-[13px] opacity-80">
                <input type="checkbox" checked={fast} onChange={(e) => setFast(e.target.checked)} className="accent-[#ff7a3d]" />
                早送り（30倍）で試す
              </label>
            </div>
            <div className="flex flex-col items-center justify-center gap-6">
              <div className="relative grid size-[240px] place-items-center">
                <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
                  <circle cx={50} cy={50} r={45} className="fill-none stroke-white/10" strokeWidth={4} />
                  <circle
                    cx={50}
                    cy={50}
                    r={45}
                    fill="none"
                    stroke={PHASES[tp].color}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 45}
                    strokeDashoffset={2 * Math.PI * 45 * (done ? 0 : left / phaseLen)}
                    style={{ transition: "stroke 0.4s" }}
                  />
                </svg>
                <div className="text-center">
                  <p className="text-[13px] opacity-70">{done ? "おつかれさまでした" : `${setNo}セット目 · ${PHASES[tp].name}`}</p>
                  <p className="font-grotesk text-[52px] leading-tight font-light tabular-nums">
                    {String(Math.floor(left / 60)).padStart(2, "0")}:{String(Math.floor(left % 60)).padStart(2, "0")}
                  </p>
                  <p className="text-[12px] opacity-55">全体 {Math.round((Math.min(elapsed, total) / total) * 100)}%</p>
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => (done ? (setElapsed(0), setRunning(true)) : setRunning((r) => !r))} className="rounded-full bg-[#fbf3ea] px-8 py-3 font-bold text-[#1a0f0a]">
                  {running ? "一時停止" : done ? "もう一度" : elapsed > 0 ? "再開" : "スタート"}
                </button>
                <button onClick={() => (setRunning(false), setElapsed(0))} className="rounded-full border border-white/25 px-6 py-3 font-bold">
                  リセット
                </button>
              </div>
              <p className="text-[12px] opacity-55">※ 動いている間は、背景の景色もタイマーに合わせて変わります</p>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[1000px] p-[clamp(22px,4vw,48px)] ${panel}`} data-crowd>
            <p className={`${eyebrow} text-[#b8e0a8]`}>CROWD</p>
            <h2 className={h2}>いまの混み具合</h2>
            <p className="mt-3 text-[14px] opacity-75">
              {now ? `${now.weekend ? "土日" : "平日"}の傾向です。` : "　"}
              {now && now.hour >= OPEN && now.hour < OPEN + crowd.length && `いま（${now.hour}時台）は${crowd[now.hour - OPEN] > 0.75 ? "混んでいます" : crowd[now.hour - OPEN] > 0.45 ? "ふつうです" : "空いています"}。`}
            </p>
            <div className="mt-8 flex h-[180px] items-end gap-1.5">
              {crowd.map((v, i) => {
                const hour = OPEN + i;
                const isNow = now?.hour === hour;
                return (
                  <div key={hour} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <motion.div
                      className="w-full rounded-t-md"
                      style={{ background: isNow ? "#ff7a3d" : v > 0.75 ? "rgba(255,122,61,0.45)" : "rgba(255,255,255,0.22)" }}
                      initial={{ height: 0 }}
                      whileInView={{ height: `${v * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.03, type: "spring", stiffness: 120, damping: 18 }}
                    />
                    <span className={`font-grotesk text-[10px] ${isNow ? "text-[#ff7a3d]" : "opacity-50"}`}>{hour}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[10vh]" data-prices>
          <p className={`${eyebrow} text-[#ff7a3d]`}>PRICE</p>
          <h2 className={`${h2} mb-10`}>料金</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
            {PRICES.map((p) => (
              <div key={p.name} className={`p-8 ${panel}`} data-price>
                <h3 className="font-mincho text-[24px] font-semibold">{p.name}</h3>
                <p className="mt-3 font-grotesk text-[40px] font-light">¥{p.price.toLocaleString()}</p>
                <p className="mt-1 text-[13px] opacity-65">{p.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[13px] opacity-65">営業時間 10:00〜24:00（最終受付 23:00）· 毎週火曜定休</p>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <div className={`p-[clamp(24px,4vw,48px)] ${panel}`}>
            <p className={`${eyebrow} text-[#6ec6ff]`}>FAQ</p>
            <h2 className={`${h2} mb-8`}>よくあるご質問</h2>
            <Accordion
              items={FAQ}
              dataAttr="data-faq"
              itemClass="border-t border-white/15 last:border-b"
              buttonClass="py-6 font-mincho text-[18px] font-semibold"
              bodyClass="pb-7 leading-[1.9] opacity-80"
              iconClass="text-[28px] text-[#ff7a3d]"
            />
          </div>
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            今日の疲れは、
            <br />
            今日のうちに流していく。
          </h2>
          <Magnetic>
            <a href="#timer" className="block rounded-full bg-[#fbf3ea] px-[40px] py-[20px] font-bold text-[#1a0f0a]">
              のれんをくぐる
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-60">※ 架空の銭湯です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
