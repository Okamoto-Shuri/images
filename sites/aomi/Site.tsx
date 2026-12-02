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
import { charsIn, fadeUp, scrubWords } from "@/lib/anim";
import { MAX_DEPTH, ZONES, aomiState } from "./state";
import Feed from "./Feed";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const EVENTS = [
  { time: "10:30", title: "イワシのトルネード", place: "大水槽「蒼の海」", min: 10 },
  { time: "11:30", title: "ペンギンのおさんぽ", place: "屋外テラス", min: 15 },
  { time: "13:00", title: "イワシのトルネード", place: "大水槽「蒼の海」", min: 10 },
  { time: "14:00", title: "深海のおはなし", place: "深海ゾーン", min: 20 },
  { time: "15:00", title: "クラゲの給餌", place: "くらげの間", min: 10 },
  { time: "16:30", title: "イワシのトルネード", place: "大水槽「蒼の海」", min: 10 },
];

const TICKETS = [
  { id: "adult", label: "おとな", sub: "高校生以上", price: 2600 },
  { id: "child", label: "こども", sub: "小・中学生", price: 1300 },
  { id: "small", label: "幼児", sub: "4歳以上", price: 700 },
];

const FAQ = [
  { q: "再入館はできますか？", a: "当日に限り、出口で手にスタンプを押せば何度でも再入館できます。" },
  { q: "ベビーカーで回れますか？", a: "館内はすべてスロープとエレベーターでつながっています。ベビーカーの貸し出しもあります。" },
  { q: "フラッシュ撮影はできますか？", a: "生き物が驚いてしまうため、フラッシュと三脚の使用はご遠慮ください。" },
  { q: "年間パスポートはありますか？", a: "おとな 5,200円 で、2回来れば元がとれます。イベントの優先入場もついています。" },
];

const eyebrow = "font-serif text-[15px] italic tracking-[0.08em] text-[#f4d35e]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,58px)] leading-[1.45] font-semibold";
const panel = "rounded-[20px] border border-white/10 bg-[#02121f]/60 backdrop-blur-[14px]";

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [depth, setDepth] = useState(0);
  const [nowMin, setNowMin] = useState<number | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({ adult: 2, child: 1, small: 0 });
  const [annual, setAnnual] = useState(false);

  // いまの時刻はブラウザで取り、30秒ごとに更新する
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.07, duration: 1.3, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 1 });
      scrubWords(q("[data-intro-text]"));

      // 潜るセクションで水深が増えていく。以降は深海のまま
      aomiState.depth = 0;
      ScrollTrigger.create({
        trigger: "[data-dive]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          aomiState.depth = self.progress;
          setDepth(self.progress);
        },
        onLeave: () => (aomiState.depth = 1),
        onLeaveBack: () => (aomiState.depth = 0),
      });

      fadeUp("[data-event]", q("[data-events]"), { stagger: 0.06 });
      fadeUp("[data-ticket] > *", q("[data-ticket]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const meters = Math.round(depth * MAX_DEPTH);
  const zone = ZONES.find((z) => meters < z.to) ?? ZONES[ZONES.length - 1];
  const temp = Math.max(4, 24 - meters * 0.02).toFixed(1);
  const next = nowMin === null ? null : EVENTS.find((e) => toMin(e.time) + e.min > nowMin);
  const total = TICKETS.reduce((s, t) => s + counts[t.id] * (annual ? t.price * 2 : t.price), 0);
  const people = Object.values(counts).reduce((a, b) => a + b, 0);
  const change = (id: string, d: number) => setCounts((c) => ({ ...c, [id]: Math.max(0, Math.min(9, c[id] + d)) }));

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="aomi" />
      <main ref={root} className="relative z-1 font-jp text-[#e6f6fb]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>Aomi Aquarium — Yokohama</p>
          <h1 className="font-mincho text-[clamp(44px,7.4vw,124px)] leading-[1.3] font-extrabold" data-title data-intro>
            深く潜るほど、
            <br />
            青くなる。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] opacity-85" data-hero-sub>
            <p>蒼海水族館は、海の表面から深海まで、水深ごとに生き物を展示する水族館です。スクロールで、潜っていきましょう。</p>
            <Magnetic className="self-start">
              <a href="#ticket" className="block rounded-full bg-[#f4d35e] px-[34px] py-[18px] font-bold text-[#02121f]">
                チケットを買う
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[640px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-intro-text>
            海の平均の深さは、およそ3,700メートル。私たちが知っている海は、そのいちばん上の、光の届く薄い層だけです。
          </p>
        </section>

        <Feed />

        <section className="relative h-[520svh]" data-dive>
          <div className="sticky top-0 flex h-svh items-center justify-between gap-8 px-[7vw]">
            <div className="w-[min(100%,420px)]">
              <p className="font-grotesk text-[12px] tracking-[0.3em] opacity-60">DEPTH</p>
              <p className="font-grotesk text-[clamp(64px,9vw,128px)] leading-none font-light tabular-nums">
                {meters.toLocaleString()}
                <small className="ml-2 text-[24px]">m</small>
              </p>
              <p className="mt-2 font-grotesk text-[13px] opacity-60">水温 {temp}℃</p>
              <AnimatePresence mode="wait">
                <motion.div key={zone.name} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.5 }}>
                  <p className="mt-8 font-serif text-[16px] text-[#f4d35e] italic">{zone.en}</p>
                  <h2 className="mt-1 font-mincho text-[clamp(30px,3.6vw,46px)] font-semibold">{zone.name}</h2>
                  <p className="mt-4 leading-[2] opacity-85">{zone.body}</p>
                  <p className="mt-4 inline-block rounded-full border border-white/20 px-4 py-1.5 text-[13px]">{zone.creature}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            {/* 右端の水深メーター */}
            <div className="relative hidden h-[64svh] w-12 md:block">
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/20" />
              {[0, 200, 1000, 2000].map((m) => (
                <div key={m} className="absolute left-0 flex w-full -translate-y-1/2 items-center gap-2" style={{ top: `${(m / MAX_DEPTH) * 100}%` }}>
                  <span className="h-px w-3 bg-white/50" />
                  <span className="font-grotesk text-[10px] whitespace-nowrap opacity-60">{m}m</span>
                </div>
              ))}
              <motion.div className="absolute left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f4d35e] shadow-[0_0_20px_#f4d35e]" style={{ top: `${depth * 100}%` }} />
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-events>
          <p className={eyebrow}>Today&apos;s events</p>
          <h2 className={`${h2} mb-4`}>今日のイベント</h2>
          <p className="mb-10 text-[14px] opacity-75">
            {next ? (
              <>
                次は <strong className="text-[#f4d35e]">{next.time}</strong> から「{next.title}」{nowMin !== null && toMin(next.time) > nowMin ? `（あと${toMin(next.time) - nowMin}分）` : "（開催中）"}
              </>
            ) : nowMin === null ? (
              "　"
            ) : (
              "本日のイベントは終了しました。また明日。"
            )}
          </p>
          <ul className="grid gap-3 md:grid-cols-2">
            {EVENTS.map((e) => {
              const start = toMin(e.time);
              const live = nowMin !== null && nowMin >= start && nowMin < start + e.min;
              const past = nowMin !== null && nowMin >= start + e.min;
              return (
                // 終わったイベントは中身だけ薄くする（li の opacity は GSAP のフェードインが使う）
                <li key={e.time + e.title} className={`flex items-center gap-5 p-5 ${panel} ${next === e ? "border-[#f4d35e]/60" : ""}`} data-event>
                  <span className={`flex flex-1 items-center gap-5 transition-opacity ${past ? "opacity-40" : ""}`}>
                    <span className="font-grotesk text-[28px] font-light tabular-nums">{e.time}</span>
                    <span className="flex-1">
                      <span className="block font-bold">{e.title}</span>
                      <span className="text-[12px] opacity-60">
                        {e.place} · {e.min}分
                      </span>
                    </span>
                  </span>
                  {live && <span className="animate-pulse rounded-full bg-[#f4d35e] px-3 py-1 text-[11px] font-bold text-[#02121f]">開催中</span>}
                </li>
              );
            })}
          </ul>
        </section>

        <section id="ticket" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[760px] p-[clamp(22px,4vw,44px)] ${panel}`} data-ticket>
            <p className={eyebrow}>Tickets</p>
            <h2 className={h2}>チケット</h2>
            <div className="mt-6 flex rounded-full bg-white/6 p-1 text-[13px]">
              {[
                [false, "1日券"],
                [true, "年間パスポート"],
              ].map(([v, label]) => (
                <button key={String(v)} onClick={() => setAnnual(v as boolean)} className="relative flex-1 rounded-full py-2.5 font-bold">
                  {annual === v && <motion.span layoutId="aomi-pass" className="absolute inset-0 rounded-full bg-[#3fc1e0]" />}
                  <span className={`relative ${annual === v ? "text-[#02121f]" : ""}`}>{label as string}</span>
                </button>
              ))}
            </div>
            <ul className="mt-6">
              {TICKETS.map((t) => (
                <li key={t.id} className="flex items-center justify-between border-b border-white/10 py-4">
                  <div>
                    <p className="font-bold">{t.label}</p>
                    <p className="text-[12px] opacity-60">
                      {t.sub} · ¥{(annual ? t.price * 2 : t.price).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => change(t.id, -1)} disabled={counts[t.id] === 0} className="size-9 rounded-full border border-white/20 disabled:opacity-30" aria-label={`${t.label}を減らす`}>
                      −
                    </button>
                    <span className="w-6 text-center font-grotesk text-[20px]">{counts[t.id]}</span>
                    <button onClick={() => change(t.id, 1)} className="size-9 rounded-full border border-white/20" aria-label={`${t.label}を増やす`}>
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <AnimatePresence mode="popLayout">
                <motion.strong key={total} className="font-grotesk text-[40px] font-light" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }}>
                  ¥{total.toLocaleString()}
                </motion.strong>
              </AnimatePresence>
              <button disabled={people === 0} className="rounded-full bg-[#f4d35e] px-8 py-4 font-bold text-[#02121f] disabled:opacity-35">
                {people}名分を購入
              </button>
            </div>
            <p className="mt-3 text-[12px] opacity-50">3歳以下は無料です</p>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Questions</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="text-[28px] text-[#f4d35e]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            光の届かない海にも、
            <br />
            生きものがいる。
          </h2>
          <Magnetic>
            <a href="#ticket" className="block rounded-full bg-[#3fc1e0] px-[40px] py-[20px] font-bold text-[#02121f]">
              会いにいく
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の水族館です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
