"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp } from "@/lib/anim";
import { pulseState } from "./state";
import Pads from "./Pads";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const FEST_DATE = new Date("2027-08-14T15:00:00+09:00").getTime();

const LINEUP = ["KAITO NEON", "SYNTH/ARIA", "LOW TIDE", "MIDNIGHT FM", "HELIX", "YUNA & THE VOID", "ORBITAL KIDS", "SUBSONIC"];

const STAGES = [
  { name: "PULSE ステージ", color: "#ff2e88", b: "海を背にした最大のメインステージ。夜は3万人が同じ低音を浴びます。" },
  { name: "TIDE ステージ", color: "#28f7ff", b: "波打ち際の砂浜ステージ。夕暮れどきのチルアウトが名物。" },
  { name: "VOID テント", color: "#a26bff", b: "完全暗転の巨大テント。レーザーと重低音だけの空間です。" },
  { name: "ORBIT 広場", color: "#ffd43b", b: "屋台と新人アーティストの広場。昼寝用のハンモックもあります。" },
];

const TIMETABLE: Record<string, { time: string; act: string; stage: string }[]> = {
  "8.14 土": [
    { time: "15:00", act: "ORBITAL KIDS", stage: "ORBIT 広場" },
    { time: "17:30", act: "LOW TIDE", stage: "TIDE ステージ" },
    { time: "19:00", act: "SUBSONIC", stage: "VOID テント" },
    { time: "21:00", act: "KAITO NEON", stage: "PULSE ステージ" },
  ],
  "8.15 日": [
    { time: "14:00", act: "YUNA & THE VOID", stage: "TIDE ステージ" },
    { time: "18:00", act: "HELIX", stage: "VOID テント" },
    { time: "20:30", act: "SYNTH/ARIA", stage: "PULSE ステージ" },
  ],
  "8.16 月・祝": [
    { time: "13:00", act: "新人オーディション枠", stage: "ORBIT 広場" },
    { time: "17:00", act: "MIDNIGHT FM", stage: "TIDE ステージ" },
    { time: "20:00", act: "ALL STARS B2B", stage: "PULSE ステージ" },
  ],
};

const TIERS = [
  { name: "1日券", price: "¥14,800", perks: ["1日入場", "全ステージ観覧"] },
  { name: "3日通し券", price: "¥36,000", perks: ["3日間入場", "先行入場", "限定リストバンド"], hot: true },
  { name: "VIP", price: "¥88,000", perks: ["3日間入場", "VIPラウンジ", "バックステージツアー"] },
];

const FAQ = [
  { q: "再入場はできますか？", a: "リストバンドを着けていれば、当日中は何度でも再入場できます。" },
  { q: "雨の場合は？", a: "雨天決行です。荒天で中止となった場合は、チケット代金を全額払い戻します。" },
  { q: "子ども連れでも大丈夫ですか？", a: "小学生以下は保護者同伴で入場無料です。耳を守るイヤーマフの無料貸し出しもあります。" },
  { q: "仕事帰りでも間に合いますか？", a: "平日にあたる最終日は、18時以降に入場できる割安な「アフター6券」（¥6,800）を販売します。" },
];

const eyebrow = "font-jp text-[13px] font-bold tracking-[0.25em] text-[#28f7ff]";
const h2 = "mt-4 font-jp text-[clamp(30px,4.4vw,64px)] leading-[1.35] font-black";
const marqueeRow = "flex w-max font-syne text-[clamp(48px,9vw,160px)] leading-[1.1] font-extrabold whitespace-nowrap";
// ホバーで data-text を ::before / ::after に複製し、色ずれのグリッチを出す
const act =
  "relative w-fit cursor-default font-syne text-[clamp(36px,6.5vw,110px)] leading-[1.05] font-extrabold tracking-[-0.03em] even:ml-auto hover:text-transparent " +
  "before:absolute before:inset-0 before:opacity-0 before:content-[attr(data-text)] hover:before:animate-glitch-1 hover:before:text-[#ff2e88] hover:before:opacity-100 " +
  "after:absolute after:inset-0 after:opacity-0 after:content-[attr(data-text)] hover:after:animate-glitch-2 hover:after:text-[#28f7ff] hover:after:opacity-100 hover:after:mix-blend-screen";
const panel = "border border-white/20 bg-[rgba(7,0,15,0.7)] backdrop-blur-[10px]";

function Digit({ value, label }: { value: number; label: string }) {
  const v = String(value).padStart(2, "0");
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative grid h-[1.15em] min-w-[2.4ch] place-items-center px-[0.2ch] overflow-hidden border border-[rgba(40,247,255,0.4)] bg-[rgba(7,0,15,0.6)] font-mono text-[clamp(30px,4vw,56px)] font-bold">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={v}
            className="block"
            initial={{ y: "-100%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
          >
            {v}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="font-jp text-[12px] tracking-[0.2em] opacity-70">{label}</span>
    </div>
  );
}

function Countdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const diff = Math.max(0, FEST_DATE - (now ?? FEST_DATE));
  const d = Math.floor(diff / 86400000);
  const h = Math.floor(diff / 3600000) % 24;
  const m = Math.floor(diff / 60000) % 60;
  const sec = Math.floor(diff / 1000) % 60;
  return (
    <div className="flex gap-[clamp(10px,2vw,28px)]">
      <Digit value={d} label="日" />
      <Digit value={h} label="時間" />
      <Digit value={m} label="分" />
      <Digit value={sec} label="秒" />
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [glitch, setGlitch] = useState(false);
  const days = Object.keys(TIMETABLE);
  const [day, setDay] = useState(days[0]);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      charsIn("[data-title]", { stagger: { each: 0.06, from: "random" }, duration: 0.9, ease: "power4.out" });
      gsap.from("[data-hero-info] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.6 });

      // マーキー：スクロール速度で傾き、上下の段で逆向きに流れる
      const rows = gsap.utils.toArray<HTMLElement>("[data-marquee-row]");
      const loops = rows.map((row, i) =>
        gsap.fromTo(row, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, duration: 18, ease: "none", repeat: -1 })
      );
      const skewTo = gsap.quickTo("[data-marquee]", "skewY", { duration: 0.4, ease: "power3" });
      ScrollTrigger.create({
        onUpdate: (self) => {
          const v = self.getVelocity();
          skewTo(gsap.utils.clamp(-10, 10, v / -250));
          loops.forEach((l) => l.timeScale(1 + Math.min(Math.abs(v) / 400, 5)));
        },
      });

      gsap.from("[data-act]", {
        xPercent: (i) => (i % 2 ? 30 : -30),
        opacity: 0,
        stagger: 0.07,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: { trigger: "[data-lineup]", start: "top 70%" },
      });
      fadeUp("[data-stage]", q("[data-stages]"), { stagger: 0.1 });
      fadeUp("[data-tt]", q("[data-timetable]"));
      fadeUp("[data-tier]", q("[data-tickets]"));
      fadeUp("[data-access-item]", q("[data-access]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const drop = () => {
    pulseState.beat = 1;
    setGlitch(true);
    window.setTimeout(() => setGlitch(false), 1200);
  };

  return (
    <SmoothScroll>
      <Scene glitch={glitch} />
      <SiteChrome slug="pulse" />
      <AnimatePresence>
        {glitch && (
          <motion.p
            className="pointer-events-none fixed inset-0 z-50 grid place-items-center font-syne text-[clamp(90px,22vw,380px)] font-extrabold tracking-[-0.05em] text-[#ff2e88] mix-blend-screen [text-shadow:8px_0_#28f7ff,-8px_0_#ff2e88]"
            initial={{ opacity: 0, scale: 1.6 }}
            animate={{ opacity: [0, 1, 0.6, 1], scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.35 }}
          >
            DROP
          </motion.p>
        )}
      </AnimatePresence>
      <main ref={root} className="relative z-1 font-grotesk text-white">
        <section className="flex min-h-svh flex-col items-center justify-center gap-6 px-[4vw] py-[10vh] text-center">
          <p className={eyebrow}>東京湾 — 3日間 ／ 4ステージ ／ 60組以上が出演</p>
          <h1
            className="font-syne text-[clamp(80px,16.5vw,320px)] leading-[0.8] font-extrabold tracking-[-0.05em] text-transparent [-webkit-text-stroke:2px_#ff2e88] [text-shadow:0_0_40px_rgba(255,46,136,0.6)]"
            data-title
            data-intro
          >
            PULSE
          </h1>
          <div className="flex flex-col items-center gap-[1.8rem]" data-hero-info>
            <p className="font-jp text-[clamp(20px,2.4vw,32px)] font-bold tracking-[0.1em] [text-shadow:0_0_14px_#07000f,0_0_28px_#07000f]">2027年 8月14日（土）〜16日（月・祝）</p>
            <Countdown />
            <motion.button
              className="border border-[#ff2e88] bg-[rgba(255,46,136,0.1)] px-8 py-4 font-jp font-bold tracking-[0.15em] text-[#ff2e88] shadow-[0_0_30px_rgba(255,46,136,0.35)]"
              onClick={drop}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.9 }}
              animate={glitch ? { x: [0, -6, 6, -3, 0] } : {}}
            >
              ▶ ビートを鳴らす
            </motion.button>
          </div>
        </section>

        <section className="overflow-hidden py-[12vh]" data-marquee>
          <div className={marqueeRow} data-marquee-row>
            {Array.from({ length: 2 }).map((_, i) => (
              <span key={i}>FEEL THE BASS ✺ 低音を浴びろ ✺ FEEL THE BASS ✺ 低音を浴びろ ✺&nbsp;</span>
            ))}
          </div>
          <div className={`${marqueeRow} text-transparent [-webkit-text-stroke:1.5px_#28f7ff]`} data-marquee-row>
            {Array.from({ length: 2 }).map((_, i) => (
              <span key={i}>夜が鳴る ✺ 地面が揺れる ✺ 夜が鳴る ✺ 地面が揺れる ✺&nbsp;</span>
            ))}
          </div>
        </section>

        <Pads onDrop={drop} />

        <section className="overflow-x-clip px-[5vw] py-[14vh]" data-lineup>
          <p className={eyebrow}>出演アーティスト 第1弾</p>
          <ul className="mt-[4vh]">
            {LINEUP.map((a) => (
              <li key={a} className={act} data-text={a} data-act>
                {a}
              </li>
            ))}
          </ul>
          <p className="mt-10 font-jp text-[14px] opacity-70">第2弾は 2027年5月に発表予定</p>
        </section>

        <section className="px-[5vw] py-[14vh]" data-stages>
          <p className={eyebrow}>ステージ</p>
          <h2 className={`${h2} mb-10`}>4つの場所で、4つの夜。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,250px),1fr))] gap-5">
            {STAGES.map((s) => (
              <motion.div
                key={s.name}
                className={`relative overflow-hidden p-7 ${panel}`}
                style={{ "--c": s.color } as React.CSSProperties}
                whileHover={{ y: -8, borderColor: s.color }}
                data-stage
              >
                <span className="absolute -top-10 -right-10 size-32 rounded-full bg-(--c) opacity-40 blur-[40px]" />
                <h3 className="relative font-jp text-[22px] font-black text-(--c)">{s.name}</h3>
                <p className="relative mt-4 font-jp text-[14px] leading-[1.9] opacity-80">{s.b}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="px-[5vw] py-[14vh]" data-timetable>
          <p className={eyebrow}>タイムテーブル</p>
          <h2 className={`${h2} mb-10`}>お目当ての時間をチェック。</h2>
          <div className="mb-6 flex flex-wrap gap-2" data-tt>
            {days.map((d) => (
              <button
                key={d}
                onClick={() => setDay(d)}
                className={`relative px-6 py-3 font-jp text-[15px] font-bold ${day === d ? "text-[#07000f]" : "border border-white/25"}`}
              >
                {day === d && <motion.span layoutId="day" className="absolute inset-0 bg-[#28f7ff]" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
                <span className="relative">{d}</span>
              </button>
            ))}
          </div>
          <div className={`p-2 ${panel}`} data-tt>
            <AnimatePresence mode="wait">
              <motion.ul key={day} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }}>
                {TIMETABLE[day].map((r) => (
                  <li key={r.time + r.act} className="grid grid-cols-[90px_1fr_auto] items-center gap-4 border-b border-white/10 px-5 py-5 last:border-0 max-sm:grid-cols-[70px_1fr]">
                    <span className="font-mono text-[18px] text-[#28f7ff]">{r.time}</span>
                    <span className="font-syne text-[clamp(20px,2.4vw,30px)] font-bold">{r.act}</span>
                    <span className="font-jp text-[13px] opacity-70 max-sm:col-start-2">{r.stage}</span>
                  </li>
                ))}
              </motion.ul>
            </AnimatePresence>
          </div>
        </section>

        <section className="px-[5vw] py-[14vh]" data-tickets>
          <p className={eyebrow}>チケット</p>
          <h2 className={`${h2} mb-10`}>早割は 2027年3月31日まで。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
            {TIERS.map((t) => (
              <motion.div
                key={t.name}
                className={`relative flex flex-col gap-4 border bg-[rgba(7,0,15,0.7)] px-7 py-9 backdrop-blur-[10px] ${
                  t.hot ? "border-[#ff2e88] shadow-[0_0_60px_rgba(255,46,136,0.3)]" : "border-white/20"
                }`}
                whileHover={{ y: -12, rotate: t.hot ? 0 : -1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                data-tier
              >
                {t.hot && <span className="absolute -top-3 right-5 bg-[#ff2e88] px-2.5 py-1 font-jp text-[12px] font-bold">いちばん人気</span>}
                <h3 className="font-jp text-[20px] font-bold tracking-[0.1em]">{t.name}</h3>
                <strong className="font-syne text-[48px]">{t.price}</strong>
                <ul className="font-jp text-[14px] leading-loose opacity-80">
                  {t.perks.map((p) => (
                    <li key={p}>— {p}</li>
                  ))}
                </ul>
                <button className={`mt-auto p-3.5 font-jp font-bold ${t.hot ? "bg-[#ff2e88] text-white" : "bg-white text-[#07000f]"}`}>購入する</button>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="px-[5vw] py-[14vh]" data-access>
          <p className={eyebrow}>アクセス</p>
          <h2 className={`${h2} mb-10`}>会場は、都心から30分。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5 font-jp">
            {[
              { t: "電車", b: "りんかい線「東京テレポート駅」から徒歩8分。終演後は臨時列車を増発します。" },
              { t: "シャトルバス", b: "東京駅・品川駅から直行便を運行（往復 ¥1,500・事前予約制）。" },
              { t: "車・駐車場", b: "会場に駐車場はありません。周辺の提携駐車場をアプリから予約できます。" },
            ].map((a) => (
              <div key={a.t} className={`p-7 ${panel}`} data-access-item>
                <h3 className="text-[20px] font-bold text-[#ff2e88]">{a.t}</h3>
                <p className="mt-3 text-[14px] leading-[1.9] opacity-80">{a.b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[5vw] pt-[14vh] pb-[20vh]" data-faqs>
          <p className={eyebrow}>よくあるご質問</p>
          <h2 className={`${h2} mb-10`}>行く前に、確認を。</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/20 last:border-b"
            buttonClass="py-6 font-jp text-[18px] font-bold"
            bodyClass="pb-7 font-jp leading-[1.9] opacity-80"
            iconClass="font-mono text-[28px] text-[#ff2e88]"
          />
          <p className="mt-16 font-jp text-[12px] opacity-50">※ 架空のフェスです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
