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
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import { mebukiState, resetMebukiState } from "./state";
import Garden from "./Garden";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STAGES = [
  { n: "01", t: "種をまく", en: "Sow", body: "品種ごとに最適な深さと間隔で、ロボットが1粒ずつ種をまきます。土は、近隣の農家から引き取った堆肥を混ぜた自家製です。" },
  { n: "02", t: "根を張る", en: "Root", body: "土の中に120個のセンサー。水分と養分の濃さを10分ごとに測り、根がいちばん伸びやすい状態を保ちます。" },
  { n: "03", t: "葉を広げる", en: "Grow", body: "LED の光の色と長さを、成長の段階に合わせて調整。夏の猛暑や長雨にも左右されず、毎日同じ品質で育ちます。" },
  { n: "04", t: "実る", en: "Harvest", body: "カメラが実の色づきを判定し、食べごろの朝に収穫。その日のうちに、あなたの食卓へ届けます。" },
];

const METRICS = [
  { id: "temp", label: "気温", unit: "℃", base: 24.5, amp: 1.2, dec: 1, color: "#e8a13a" },
  { id: "hum", label: "湿度", unit: "%", base: 68, amp: 4, dec: 0, color: "#5aa4d6" },
  { id: "soil", label: "土壌水分", unit: "%", base: 41, amp: 3, dec: 0, color: "#4d8a3a" },
  { id: "co2", label: "CO₂", unit: "ppm", base: 820, amp: 40, dec: 0, color: "#8a6ad6" },
] as const;

const AI_LOG = [
  "区画B の土壌水分が 38% を下回ったため、1.2L 給水しました",
  "日照が不足する予報のため、明日の LED 点灯を 40 分延長します",
  "トマト 3列目の実が色づきました。明朝 5:00 に収穫予定です",
  "湿度が上がってきたので、換気扇を 20% 強めました",
  "バジルの葉の色から、窒素がやや不足と判定。液肥を調整しました",
];

const VEGGIES = [
  { id: "tomato", e: "🍅", name: "ミニトマト", p: 380 },
  { id: "lettuce", e: "🥬", name: "フリルレタス", p: 280 },
  { id: "basil", e: "🌿", name: "スイートバジル", p: 240 },
  { id: "cucumber", e: "🥒", name: "きゅうり", p: 220 },
  { id: "pepper", e: "🫑", name: "カラーピーマン", p: 320 },
  { id: "berry", e: "🍓", name: "いちご", p: 680 },
  { id: "micro", e: "🌱", name: "マイクログリーン", p: 300 },
  { id: "carrot", e: "🥕", name: "ミニにんじん", p: 260 },
];

const SIZES = [
  { id: "s", label: "S", max: 3, note: "1〜2人" },
  { id: "m", label: "M", max: 5, note: "2〜3人" },
  { id: "l", label: "L", max: 7, note: "4人〜" },
];

const ROUTE = [
  { time: "5:00", t: "収穫", b: "食べごろを判定した実だけを摘み取ります" },
  { time: "7:00", t: "箱詰め", b: "洗わずに、紙の緩衝材で包みます" },
  { time: "9:00", t: "出発", b: "農場から都内へ、平均 8km の短い旅" },
  { time: "18:00", t: "お届け", b: "その日の夕食に間に合います" },
];

const FAQ = [
  { q: "土を使っているのですか？", a: "はい。水耕栽培ではなく、センサーで管理した土で育てています。土で育てたほうが、味が濃くなる品種が多いからです。" },
  { q: "農薬は使っていますか？", a: "屋内の閉じた環境で育てているため、農薬は一切使っていません。収穫後に洗わずお届けしているのもそのためです。" },
  { q: "配送エリアは？", a: "現在は東京23区と、川崎市・横浜市の一部です。エリアは順次広げています。" },
  { q: "途中でお休みできますか？", a: "マイページから、前の週の水曜日までに設定いただければ、何回でもお休みできます。" },
];

const eyebrow = "font-grotesk text-[12px] font-bold tracking-[0.3em] text-[#4d8a3a] uppercase";
const h2 = "mt-4 text-[clamp(30px,4.4vw,64px)] leading-[1.35] font-bold tracking-[-0.01em]";
const panel = "rounded-[28px] border border-[#23301f]/10 bg-[#fbf8f0]/80 backdrop-blur-[12px]";
const HISTORY = 40;

function useSensor() {
  const [data, setData] = useState<Record<string, number[]>>(() =>
    Object.fromEntries(METRICS.map((m) => [m.id, Array.from({ length: HISTORY }, (_, i) => m.base + Math.sin(i * 0.4) * m.amp * 0.5)]))
  );
  useEffect(() => {
    const id = setInterval(() => {
      setData((d) =>
        Object.fromEntries(
          METRICS.map((m) => {
            const arr = d[m.id];
            const last = arr[arr.length - 1];
            // 基準値に引き戻されながらゆらぐ
            const next = last + (m.base - last) * 0.15 + (Math.random() - 0.5) * m.amp;
            return [m.id, [...arr.slice(1), next]];
          })
        )
      );
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return data;
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const sensor = useSensor();
  const [metric, setMetric] = useState<(typeof METRICS)[number]["id"]>("soil");
  const [log, setLog] = useState(0);
  const [size, setSize] = useState("m");
  const [weekly, setWeekly] = useState(true);
  const [picked, setPicked] = useState<string[]>(["tomato", "lettuce", "basil"]);

  useEffect(() => {
    const id = setInterval(() => setLog((l) => (l + 1) % AI_LOG.length), 3500);
    return () => clearInterval(id);
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.2, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.8 });

      // 4つのステージを通過するあいだに、種から実まで育つ
      mebukiState.grow = 0.1;
      const stages = gsap.utils.toArray<HTMLElement>("[data-stage]");
      ScrollTrigger.create({
        trigger: stages[0],
        start: "top center",
        endTrigger: stages[stages.length - 1],
        end: "center center",
        onUpdate: (self) => (mebukiState.grow = 0.1 + self.progress * 0.9),
        onLeave: () => (mebukiState.grow = 1),
        onLeaveBack: () => (mebukiState.grow = 0.1),
      });
      stages.forEach((el) => {
        gsap.from(el.querySelectorAll("[data-stage-inner] > *"), {
          opacity: 0,
          y: 30,
          stagger: 0.1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 60%", end: "bottom 40%", toggleActions: "play reverse play reverse" },
        });
      });

      fadeUp("[data-dash] > *", q("[data-dash]"), { stagger: 0.1 });
      countUp(q("[data-stats]"));
      fadeUp("[data-stat]", q("[data-stats]"), { stagger: 0.1 });
      fadeUp("[data-box] > *", q("[data-box]"), { stagger: 0.1 });

      // 農場から食卓までの線が伸びる
      gsap.from("[data-route-line]", { scaleY: 0, ease: "none", scrollTrigger: { trigger: "[data-route]", start: "top 70%", end: "bottom 60%", scrub: true } });
      gsap.utils.toArray<HTMLElement>("[data-route-item]").forEach((el) => {
        gsap.from(el, { opacity: 0, y: 30, duration: 0.8, scrollTrigger: { trigger: el, start: "top 75%", toggleActions: "play none none reverse" } });
      });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      return resetMebukiState;
    },
    { scope: root }
  );

  const m = METRICS.find((x) => x.id === metric)!;
  const series = sensor[metric];
  const lo = m.base - m.amp * 2.5;
  const hi = m.base + m.amp * 2.5;
  const points = series.map((v, i) => `${(i / (HISTORY - 1)) * 600},${200 - ((v - lo) / (hi - lo)) * 200}`).join(" ");
  const nowVal = series[series.length - 1];

  const cap = SIZES.find((s) => s.id === size)!.max;
  const chosen = picked.slice(0, cap);
  const perBox = chosen.reduce((s, id) => s + VEGGIES.find((v) => v.id === id)!.p, 0) + 500;
  const monthly = perBox * (weekly ? 4 : 2);
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= cap ? p : [...p, id]));

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="mebuki" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#23301f]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className="font-grotesk text-[13px] font-bold tracking-[0.3em] text-[#4d8a3a]">MEBUKI FARMS</p>
          <h1 className="text-[clamp(46px,7.6vw,132px)] leading-[1.2] font-bold tracking-[-0.03em]" data-title data-intro>
            芽吹くところから、
            <br />
            <span className="text-[#4d8a3a]">食卓まで。</span>
          </h1>
          <div className="flex max-w-[520px] flex-col gap-8 text-[16px] leading-[1.9] text-[#23301f]/75" data-hero-sub>
            <p>センサーと土で育てる、都市の屋内農場。今朝とれた野菜を、その日のうちにお届けします。</p>
            <Magnetic className="self-start">
              <a href="#box" className="block rounded-full bg-[#4d8a3a] px-[34px] py-[18px] font-bold text-white shadow-[0_14px_40px_rgba(77,138,58,0.35)]">
                野菜の定期便をつくる
              </a>
            </Magnetic>
          </div>
        </section>

        {STAGES.map((st) => (
          <section key={st.n} className="flex min-h-svh items-center px-[7vw]" data-stage>
            <div className={`max-w-[460px] p-9 ${panel}`} data-stage-inner>
              <span className="font-grotesk text-[13px] font-bold text-[#4d8a3a]">STAGE {st.n}</span>
              <h2 className="my-2 text-[clamp(40px,5vw,76px)] font-bold">{st.t}</h2>
              <p className="mb-5 font-grotesk text-[14px] tracking-[0.2em] text-[#e8a13a] uppercase">{st.en}</p>
              <p className="leading-[1.9] text-[#23301f]/75">{st.body}</p>
            </div>
          </section>
        ))}

        <section className="px-[7vw] py-[14vh]">
          <div className={`grid gap-8 p-[clamp(20px,4vw,44px)] lg:grid-cols-[1.5fr_1fr] ${panel}`} data-dash>
            <div>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className={eyebrow}>Farm dashboard</p>
                  <h2 className="mt-3 text-[clamp(26px,3vw,40px)] font-bold">いまの農場の様子</h2>
                </div>
                <p className="flex items-center gap-2 font-grotesk text-[12px] text-[#23301f]/60">
                  <span className="size-2 animate-pulse rounded-full bg-[#e2432f]" /> LIVE · 区画B
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-1.5">
                {METRICS.map((x) => (
                  <button
                    key={x.id}
                    onClick={() => setMetric(x.id)}
                    className={`relative rounded-full px-4 py-2 text-[13px] font-bold transition-colors ${metric === x.id ? "text-white" : "bg-[#23301f]/5 text-[#23301f]/70"}`}
                  >
                    {metric === x.id && <motion.span layoutId="metric-pill" className="absolute inset-0 rounded-full" style={{ background: x.color }} />}
                    <span className="relative">{x.label}</span>
                  </button>
                ))}
              </div>
              <div className="mt-6 flex items-baseline gap-2">
                <strong className="font-grotesk text-[64px] leading-none font-bold tabular-nums" style={{ color: m.color }}>
                  {nowVal.toFixed(m.dec)}
                </strong>
                <span className="text-[15px] text-[#23301f]/60">{m.unit}</span>
              </div>
              <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="mt-4 h-[180px] w-full">
                {[50, 100, 150].map((y) => (
                  <line key={y} x1={0} x2={600} y1={y} y2={y} stroke="#23301f" strokeOpacity={0.08} vectorEffect="non-scaling-stroke" />
                ))}
                <polygon points={`0,200 ${points} 600,200`} fill={m.color} fillOpacity={0.12} />
                <polyline points={points} fill="none" stroke={m.color} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div className="flex flex-col gap-4 rounded-[20px] bg-[#23301f] p-7 text-[#f3efe4]">
              <p className="font-grotesk text-[12px] tracking-[0.25em] text-[#a8d88f] uppercase">AI grower</p>
              <p className="text-[14px] text-[#f3efe4]/60">農場を管理する AI が、いま考えていること</p>
              <div className="min-h-[7em]">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={log}
                    className="text-[18px] leading-[1.8] font-bold"
                    initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                    transition={{ duration: 0.4 }}
                  >
                    {AI_LOG[log]}
                  </motion.p>
                </AnimatePresence>
              </div>
              <div className="mt-auto flex gap-1">
                {AI_LOG.map((_, i) => (
                  <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i === log ? "bg-[#a8d88f]" : "bg-[#f3efe4]/15"}`} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <Garden />

        <section className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-8 px-[7vw] py-[10vh]" data-stats>
          {[
            { to: "95", unit: "%", l: "露地栽培と比べた、水の使用量の削減" },
            { to: "0", unit: "回", l: "農薬の使用" },
            { to: "22", unit: "回", l: "1年間の収穫サイクル" },
            { to: "8", unit: "km", l: "農場から食卓までの平均距離" },
          ].map((s) => (
            <div key={s.l} className="border-t-2 border-[#23301f] pt-5" data-stat>
              <strong className="font-grotesk text-[clamp(52px,6vw,90px)] leading-none font-bold tracking-[-0.03em] text-[#4d8a3a] tabular-nums">
                <span data-to={s.to}>0</span>
                <small className="ml-1 font-jp text-[0.3em] text-[#23301f]">{s.unit}</small>
              </strong>
              <p className="mt-3 text-[14px] text-[#23301f]/65">{s.l}</p>
            </div>
          ))}
        </section>

        <section id="box" className="px-[7vw] py-[14vh]">
          <div className={`grid gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1.4fr_1fr] ${panel}`} data-box>
            <div>
              <p className={eyebrow}>Build your box</p>
              <h2 className={h2}>
                定期便の中身を、
                <br />
                選ぶ。
              </h2>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <span className="text-[13px] text-[#23301f]/60">箱のサイズ</span>
                {SIZES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSize(s.id);
                      setPicked((p) => p.slice(0, s.max));
                    }}
                    className={`flex items-baseline gap-2 rounded-xl border-2 px-4 py-2 transition-colors ${size === s.id ? "border-[#4d8a3a] bg-[#4d8a3a] text-white" : "border-[#23301f]/10"}`}
                  >
                    <span className="font-grotesk text-[18px] font-bold">{s.label}</span>
                    <span className="text-[11px] opacity-75">{s.note}</span>
                  </button>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
                {VEGGIES.map((v) => {
                  const on = chosen.includes(v.id);
                  const full = !on && chosen.length >= cap;
                  return (
                    <motion.button
                      key={v.id}
                      onClick={() => toggle(v.id)}
                      disabled={full}
                      aria-pressed={on}
                      whileTap={{ scale: 0.94 }}
                      className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 p-4 transition-[border-color,background-color,opacity] disabled:opacity-40 ${on ? "border-[#4d8a3a] bg-[#4d8a3a]/10" : "border-[#23301f]/8 bg-white/50"}`}
                    >
                      <motion.span className="text-[36px]" animate={{ scale: on ? 1.15 : 1, rotate: on ? -8 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 12 }}>
                        {v.e}
                      </motion.span>
                      <span className="text-[13px] font-bold">{v.name}</span>
                      <span className="font-grotesk text-[12px] text-[#23301f]/55">¥{v.p}</span>
                      {on && <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-[#4d8a3a] text-[11px] text-white">✓</span>}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-5 rounded-[22px] bg-[#23301f] p-8 text-[#f3efe4]">
              <p className="font-grotesk text-[12px] tracking-[0.25em] text-[#a8d88f] uppercase">Your box</p>
              {/* 箱の中身。選ぶと野菜が箱に入っていく */}
              <div className="relative grid min-h-[120px] grid-cols-4 content-end gap-1 rounded-b-[16px] border-x-4 border-b-4 border-[#c9a36a] p-3">
                <AnimatePresence>
                  {chosen.map((id) => (
                    <motion.span
                      key={id}
                      layout
                      className="text-center text-[30px]"
                      initial={{ y: -80, opacity: 0, rotate: -30 }}
                      animate={{ y: 0, opacity: 1, rotate: 0 }}
                      exit={{ y: -40, opacity: 0, scale: 0.5 }}
                      transition={{ type: "spring", stiffness: 300, damping: 18 }}
                    >
                      {VEGGIES.find((v) => v.id === id)!.e}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
              <div>
                <div className="flex justify-between text-[12px] text-[#f3efe4]/60">
                  <span>{chosen.length} / {cap} 品</span>
                  <span>{chosen.length < cap ? `あと${cap - chosen.length}品選べます` : "箱がいっぱいです"}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f3efe4]/15">
                  <motion.div className="h-full bg-[#a8d88f]" animate={{ width: `${(chosen.length / cap) * 100}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-2 rounded-xl bg-[#f3efe4]/10 p-1 text-[13px]">
                {["毎週", "隔週"].map((l, i) => (
                  <button key={l} onClick={() => setWeekly(i === 0)} className={`relative rounded-lg py-2.5 font-bold ${weekly === (i === 0) ? "text-[#23301f]" : "text-[#f3efe4]/70"}`}>
                    {weekly === (i === 0) && <motion.span layoutId="mebuki-freq" className="absolute inset-0 rounded-lg bg-[#a8d88f]" />}
                    <span className="relative">{l}</span>
                  </button>
                ))}
              </div>
              <div className="mt-auto">
                <p className="text-[12px] text-[#f3efe4]/60">1箱 ¥{perBox.toLocaleString()}（送料込み）· 月あたり</p>
                <AnimatePresence mode="popLayout">
                  <motion.strong key={monthly} className="block font-grotesk text-[44px] font-bold tabular-nums" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }}>
                    ¥{monthly.toLocaleString()}
                  </motion.strong>
                </AnimatePresence>
              </div>
              <button disabled={!chosen.length} className="rounded-xl bg-[#e8a13a] py-4 font-bold text-[#23301f] transition-opacity disabled:opacity-40">
                {chosen.length ? "この内容で申し込む" : "野菜を選んでください"}
              </button>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-route>
          <p className={eyebrow}>Farm to table</p>
          <h2 className={`${h2} mb-12`}>朝とれて、夜には食卓に。</h2>
          <div className="relative max-w-[640px] pl-10">
            <span className="absolute top-2 bottom-2 left-[7px] w-0.5 origin-top bg-[#4d8a3a]" data-route-line />
            {ROUTE.map((r) => (
              <div key={r.t} className="relative pb-12 last:pb-0" data-route-item>
                <span className="absolute top-2 -left-10 size-4 rounded-full border-4 border-[#f3efe4] bg-[#4d8a3a]" />
                <p className="font-grotesk text-[14px] font-bold text-[#e8a13a]">{r.time}</p>
                <h3 className="mt-1 text-[24px] font-bold">{r.t}</h3>
                <p className="mt-1 text-[14px] text-[#23301f]/65">{r.b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#23301f]/15 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] text-[#23301f]/70"
            iconClass="text-[28px] text-[#4d8a3a]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,92px)] leading-[1.3] font-bold">
            今日の野菜は、
            <br />
            <span className="text-[#4d8a3a]">今朝、芽吹いた。</span>
          </h2>
          <Magnetic>
            <a href="#box" className="block rounded-full bg-[#4d8a3a] px-[40px] py-[20px] font-bold text-white">
              定期便をはじめる
            </a>
          </Magnetic>
          <p className="text-[12px] text-[#23301f]/50">※ 架空の農場です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
