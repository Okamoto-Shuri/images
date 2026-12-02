"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, countUp, fadeUp, scrubWords } from "@/lib/anim";
import { EXERCISES, formState, type Exercise, type Joint } from "./state";
import Coach from "./Coach";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const GOALS = [
  { id: "fat", name: "体脂肪を落とす", menu: ["全身サーキット", "有酸素 20分", "スクワット", "体幹"] },
  { id: "strength", name: "筋力をつける", menu: ["スクワット", "ベンチプレス", "デッドリフト", "懸垂"] },
  { id: "posture", name: "姿勢を整える", menu: ["ヒップヒンジ", "肩甲骨まわり", "体幹", "ストレッチ"] },
];
const PERIODS = [
  { months: 2, price: 69800 },
  { months: 3, price: 98000 },
  { months: 6, price: 178000 },
];
const DAYS = ["月", "火", "水", "木", "金", "土", "日"];

const GAUGES: { joint: Joint; label: string }[] = [
  { joint: "knee", label: "膝の角度" },
  { joint: "hip", label: "股関節の角度" },
  { joint: "elbow", label: "肘の角度" },
  { joint: "shoulder", label: "肩の角度" },
];
const reached = (t: Exercise["target"], deg: number) => (t.best === "min" ? deg <= t.deg : deg >= t.deg);

// 運動の強さ（METs）
const ACTIVITIES = [
  { name: "スクワット（中強度）", mets: 5 },
  { name: "ウォーキング", mets: 3.5 },
  { name: "ランニング（8km/h）", mets: 8.3 },
  { name: "ヨガ", mets: 2.5 },
  { name: "サーキットトレーニング", mets: 8 },
];

const FAQ = [
  { q: "運動が苦手でも大丈夫ですか？", a: "会員の6割は、運動習慣のなかった方です。最初の2週間は、フォームを覚えることだけに集中します。" },
  { q: "食事制限はありますか？", a: "極端な制限はしません。毎日の食事の写真を送っていただき、続けられる範囲で改善を提案します。" },
  { q: "予約の変更はできますか？", a: "前日の21時まで、アプリから無料で変更できます。" },
  { q: "体験だけでも受けられますか？", a: "フォーム分析つきの60分体験（3,300円）があります。入会しなくても、分析結果はお持ち帰りいただけます。" },
];

const eyebrow = "font-mono text-[12px] tracking-[0.25em] text-[#c6ff3d]";
const h2 = "mt-3 font-grotesk text-[clamp(30px,4.2vw,60px)] leading-[1.2] font-bold tracking-[-0.02em]";
const panel = "rounded-[16px] border border-white/10 bg-[#0a0a0a]/78 backdrop-blur-[12px]";

function Gauge({ label, value, ok }: { label: string; value: number; ok?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] opacity-60">{label}</span>
        <span className={`font-grotesk text-[28px] font-bold tabular-nums ${ok ? "text-[#c6ff3d]" : ""}`}>
          {Math.round(value)}
          <small className="text-[14px]">°</small>
        </span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#c6ff3d]" style={{ width: `${(value / 180) * 100}%` }} />
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [ex, setEx] = useState(0);
  const [live, setLive] = useState({ angles: { ...formState.angles }, lo: formState.lo, hi: formState.hi, reps: 0 });
  const [goal, setGoal] = useState(0);
  const [freq, setFreq] = useState(2);
  const [period, setPeriod] = useState(1);
  const [weight, setWeight] = useState(60);
  const [act, setAct] = useState(0);
  const [minutes, setMinutes] = useState(30);

  // Scene が毎フレーム書く関節角度を、10fps ほどで読み取って表示する
  useEffect(() => {
    let id = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 100) {
        last = t;
        setLive({ angles: { ...formState.angles }, lo: formState.lo, hi: formState.hi, reps: formState.reps });
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.04, duration: 1.1, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });
      scrubWords(q("[data-intro-text]"));
      fadeUp("[data-lab] > *", q("[data-lab]"), { stagger: 0.08 });
      fadeUp("[data-plan] > *", q("[data-plan]"), { stagger: 0.08 });
      fadeUp("[data-cal] > *", q("[data-cal]"), { stagger: 0.08 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      countUp(root.current!);
    },
    { scope: root }
  );

  const pickEx = (i: number) => {
    setEx(i);
    formState.exercise = i;
  };
  const cur = EXERCISES[ex];
  const g = GOALS[goal];
  const pr = PERIODS[period];
  // 週の頻度に応じて料金が変わる（週1は0.7倍、週3は1.35倍）
  const price = Math.round((pr.price * [0.7, 1, 1.35][freq - 1]) / 100) * 100;
  // 週の中で、なるべく間をあけてトレーニング日を置く
  const trainDays = { 1: [2], 2: [1, 4], 3: [0, 2, 4] }[freq as 1 | 2 | 3];
  const kcal = Math.round(ACTIVITIES[act].mets * weight * (minutes / 60) * 1.05);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="formlab" />
      <main ref={root} className="relative z-1 font-jp text-[#f0f0f0]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>FORM LAB — PERSONAL TRAINING</p>
          <h1 className="text-[clamp(34px,6.8vw,116px)] leading-[1.2] font-black tracking-[-0.02em]" data-title data-intro>
            正しいフォームが、
            <br />
            いちばんの近道。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] opacity-80" data-hero-sub>
            <p>FORM LAB は、カメラで関節の角度を測りながら指導する、パーソナルジムです。</p>
            <Magnetic className="self-start">
              <a href="#lab" className="block rounded-full bg-[#c6ff3d] px-[34px] py-[18px] font-bold text-[#0a0a0a]">
                フォーム分析を見る
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[600px] text-[clamp(22px,2.8vw,40px)] leading-[1.9] font-bold" data-intro-text>
            同じスクワットでも、膝の角度が10度違えば、効く筋肉が変わります。感覚ではなく数字で、あなたの体の動きを見ていきます。
          </p>
        </section>

        <section id="lab" className="flex min-h-svh items-center px-[7vw] py-[10vh]">
          <div className={`w-[min(100%,440px)] p-7 ${panel}`} data-lab>
            <p className={eyebrow}>LIVE ANALYSIS</p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {EXERCISES.map((e, i) => (
                <button key={e.id} onClick={() => pickEx(i)} className={`relative rounded-full px-4 py-2 text-[13px] font-bold ${ex === i ? "text-[#0a0a0a]" : "bg-white/6"}`}>
                  {ex === i && <motion.span layoutId="form-ex" className="absolute inset-0 rounded-full bg-[#c6ff3d]" />}
                  <span className="relative">{e.name}</span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={cur.id} className="mt-5 min-h-[3.8em] text-[14px] leading-[1.9] opacity-75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {cur.cue}
              </motion.p>
            </AnimatePresence>
            <div className="mt-5 flex flex-col gap-3.5">
              {GAUGES.map((g) => (
                <Gauge key={g.joint} label={g.label} value={live.angles[g.joint]} ok={cur.target.joint === g.joint && reached(cur.target, live.angles[g.joint])} />
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
              <div>
                <p className="text-[12px] opacity-60">回数</p>
                <p className="font-grotesk text-[36px] leading-none font-bold tabular-nums">{live.reps}</p>
              </div>
              <p className={`rounded-full px-4 py-2 text-[13px] font-bold ${live.reps > 0 ? "bg-[#c6ff3d]/15 text-[#c6ff3d]" : "bg-white/6 opacity-60"}`}>{live.reps > 0 ? (reached(cur.target, live[cur.target.best === "min" ? "lo" : "hi"][cur.target.joint]) ? cur.good : cur.more) : "計測中…"}</p>
            </div>
          </div>
        </section>

        <Coach />

        <section className="px-[7vw] py-[10vh]">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4">
            {[
              { to: 92, unit: "%", k: "3か月続いた人の割合" },
              { to: 4.2, dec: 1, unit: "kg", k: "3か月の平均減量" },
              { to: 17, unit: "点", k: "カメラで追う関節" },
              { to: 1200, unit: "人", k: "これまでの会員" },
            ].map((s) => (
              <div key={s.k} className={`p-7 ${panel}`}>
                <p className="font-grotesk text-[clamp(38px,3.8vw,52px)] leading-none font-bold">
                  <span data-to={s.to} data-dec={s.dec ?? 0}>
                    0
                  </span>
                  <small className="ml-1 text-[15px] text-[#c6ff3d]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-65">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto grid max-w-[1040px] gap-10 p-[clamp(22px,4vw,48px)] md:grid-cols-2 ${panel}`} data-plan>
            <div className="flex flex-col gap-6">
              <div>
                <p className={eyebrow}>PLAN BUILDER</p>
                <h2 className={h2}>あなたのプラン</h2>
              </div>
              <div>
                <p className="text-[13px] font-bold">目的</p>
                <div className="mt-3 flex flex-col gap-2">
                  {GOALS.map((x, i) => (
                    <button
                      key={x.id}
                      onClick={() => setGoal(i)}
                      className={`rounded-xl border px-4 py-3 text-left text-[14px] font-bold transition-colors ${goal === i ? "border-[#c6ff3d] bg-[#c6ff3d]/10" : "border-white/10"}`}
                    >
                      {x.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[13px] font-bold">頻度</p>
                <div className="mt-3 flex gap-2">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      onClick={() => setFreq(n)}
                      className={`flex-1 rounded-xl border py-3 font-grotesk font-bold transition-colors ${freq === n ? "border-[#c6ff3d] bg-[#c6ff3d] text-[#0a0a0a]" : "border-white/10"}`}
                    >
                      週{n}回
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[13px] font-bold">期間</p>
                <div className="mt-3 flex gap-2">
                  {PERIODS.map((x, i) => (
                    <button
                      key={x.months}
                      onClick={() => setPeriod(i)}
                      className={`flex-1 rounded-xl border py-3 font-grotesk font-bold transition-colors ${period === i ? "border-[#c6ff3d] bg-[#c6ff3d] text-[#0a0a0a]" : "border-white/10"}`}
                    >
                      {x.months}か月
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-6">
              <p className="text-[13px] font-bold">1週間のスケジュール</p>
              <div className="grid grid-cols-7 gap-1.5">
                {DAYS.map((d, i) => {
                  const k = trainDays.indexOf(i);
                  return (
                    <div key={d} className="flex flex-col items-center gap-2">
                      <span className="text-[12px] opacity-60">{d}</span>
                      <motion.div layout className={`flex h-[120px] w-full items-end justify-center rounded-lg p-1 ${k >= 0 ? "bg-[#c6ff3d]" : "bg-white/5"}`}>
                        {k >= 0 && (
                          <motion.span key={`${goal}-${freq}-${i}`} className="text-center text-[10px] leading-[1.3] font-bold text-[#0a0a0a] [writing-mode:vertical-rl]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                            {g.menu[k % g.menu.length]}
                          </motion.span>
                        )}
                      </motion.div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[13px] leading-[1.8] opacity-70">休みの日は、アプリで送られてくる10分のストレッチだけ。筋肉が回復する時間も、トレーニングのうちです。</p>
              <div className="mt-auto flex items-end justify-between border-t border-white/10 pt-5">
                <div>
                  <p className="text-[12px] opacity-60">
                    {pr.months}か月 · 週{freq}回 · 全{pr.months * 4 * freq}回
                  </p>
                  <AnimatePresence mode="popLayout">
                    <motion.p key={price} className="font-grotesk text-[40px] font-bold" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
                      ¥{price.toLocaleString()}
                    </motion.p>
                  </AnimatePresence>
                </div>
                <p className="text-right text-[12px] opacity-60">
                  1回あたり
                  <br />
                  <span className="font-grotesk text-[18px] font-bold opacity-100">¥{Math.round(price / (pr.months * 4 * freq)).toLocaleString()}</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[760px] p-[clamp(22px,4vw,44px)] ${panel}`} data-cal>
            <p className={eyebrow}>CALORIE</p>
            <h2 className="mt-3 text-[clamp(24px,3vw,36px)] font-black">どれくらい消費する？</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span className="flex justify-between text-[13px] font-bold">
                  体重
                  <span className="font-grotesk">{weight} kg</span>
                </span>
                <input type="range" min={35} max={120} value={weight} onChange={(e) => setWeight(Number(e.target.value))} className="accent-[#c6ff3d]" />
              </label>
              <label className="flex flex-col gap-2">
                <span className="flex justify-between text-[13px] font-bold">
                  時間
                  <span className="font-grotesk">{minutes} 分</span>
                </span>
                <input type="range" min={5} max={120} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="accent-[#c6ff3d]" />
              </label>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {ACTIVITIES.map((a, i) => (
                <button key={a.name} onClick={() => setAct(i)} className={`rounded-full border px-4 py-2 text-[13px] transition-colors ${act === i ? "border-[#c6ff3d] text-[#c6ff3d]" : "border-white/12 opacity-75"}`}>
                  {a.name}
                </button>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-6">
              <p className="font-grotesk text-[56px] leading-none font-bold text-[#c6ff3d] tabular-nums">
                {kcal}
                <small className="ml-1 text-[18px] text-[#f0f0f0]">kcal</small>
              </p>
              <p className="text-[13px] opacity-65">ごはん 約{(kcal / 234).toFixed(1)}杯ぶん</p>
            </div>
            <p className="mt-3 text-[11px] opacity-45">※ METs × 体重 × 時間 × 1.05 で計算した目安です</p>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくある質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/12 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-70"
            iconClass="text-[28px] text-[#c6ff3d]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,84px)] leading-[1.3] font-black">
            3か月後の体は、
            <br />
            今日の1回から。
          </h2>
          <Magnetic>
            <a href="#lab" className="block rounded-full bg-[#c6ff3d] px-[40px] py-[20px] font-bold text-[#0a0a0a]">
              60分の体験を予約する
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のパーソナルジムです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
