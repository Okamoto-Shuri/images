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
import { DIALS, METALS, STRAPS, kairosState } from "./state";
import Crown from "./Crown";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const PARTS = [
  { n: "01", title: "香箱", en: "Barrel", body: "ぜんまいを収めた、いちばん大きな歯車。巻き上げた力を、72時間かけて少しずつ送り出します。" },
  { n: "02", title: "輪列", en: "Gear train", body: "二番車から四番車へ。歯数の比で回転を速め、四番車はちょうど1分で1回転し、秒針を運びます。" },
  { n: "03", title: "脱進機", en: "Escapement", body: "とがった歯のガンギ車を、アンクルが1秒に8回止めては放す。時計が「カチカチ」と鳴るのはここです。" },
  { n: "04", title: "テンプ", en: "Balance", body: "髪の毛より細いひげぜんまいで、左右に振れ続ける心臓部。この往復の正確さが、時計の精度を決めます。" },
];

const CITIES = [
  { name: "東京", en: "Tokyo", tz: "Asia/Tokyo" },
  { name: "シンガポール", en: "Singapore", tz: "Asia/Singapore" },
  { name: "パリ", en: "Paris", tz: "Europe/Paris" },
  { name: "ロンドン", en: "London", tz: "Europe/London" },
  { name: "ニューヨーク", en: "New York", tz: "America/New_York" },
  { name: "サンフランシスコ", en: "San Francisco", tz: "America/Los_Angeles" },
];

const BASE = 980000;

const FAQ = [
  { q: "どれくらい正確ですか？", a: "1日あたり −2〜+4秒で調整しています。機械式時計は温度や姿勢でわずかに変わるため、6つの姿勢と3つの温度で検査しています。" },
  { q: "毎日巻く必要はありますか？", a: "腕に着けていれば自動で巻き上がります。外しておいても72時間は動き続けます。" },
  { q: "オーバーホールはどれくらいの間隔ですか？", a: "5年ごとをおすすめしています。部品はすべて工房で保管しており、何十年先でも修理できます。" },
  { q: "防水ですか？", a: "10気圧防水です。手洗いや雨は問題ありませんが、サウナや温泉ではお外しください。" },
];

const eyebrow = "font-grotesk text-[12px] font-semibold tracking-[0.35em] text-[#d8b56a]";
const h2 = "mt-4 font-serif text-[clamp(32px,4.4vw,64px)] leading-[1.25]";
const panel = "rounded-[6px] border border-white/10 bg-[#0b0b0c]/75 backdrop-blur-[12px]";

function timeIn(tz: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { h: get("hour"), m: get("minute"), s: get("second") };
}

function MiniClock({ h, m, s }: { h: number; m: number; s: number }) {
  const night = h < 6 || h >= 18;
  return (
    <svg viewBox="-50 -50 100 100" className="size-[88px]">
      <circle r={46} className={night ? "fill-[#16161a] stroke-white/15" : "fill-[#efece4] stroke-[#d8b56a]"} strokeWidth={2} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} y1={-40} y2={i % 3 === 0 ? -32 : -36} transform={`rotate(${i * 30})`} className={night ? "stroke-white/50" : "stroke-[#1a1a1a]/60"} strokeWidth={i % 3 === 0 ? 3 : 1.5} />
      ))}
      <line y2={-22} transform={`rotate(${((h % 12) + m / 60) * 30})`} className={night ? "stroke-white" : "stroke-[#1a1a1a]"} strokeWidth={4} strokeLinecap="round" />
      <line y2={-34} transform={`rotate(${(m + s / 60) * 6})`} className={night ? "stroke-white" : "stroke-[#1a1a1a]"} strokeWidth={2.5} strokeLinecap="round" />
      <line y1={8} y2={-38} transform={`rotate(${s * 6})`} className="stroke-[#d23a2a]" strokeWidth={1} />
      <circle r={3} className="fill-[#d8b56a]" />
    </svg>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState(0);
  const [dial, setDial] = useState(0);
  const [metal, setMetal] = useState(1);
  const [strap, setStrap] = useState(0);
  const [engrave, setEngrave] = useState("");
  const [now, setNow] = useState<Date | null>(null);

  // 世界時計は、ブラウザの時刻をもとにマウント後から1秒ごとに更新する
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.2, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // ムーブメントのセクションで分解し、終わりにかけて組み戻す
      kairosState.explode = 0;
      ScrollTrigger.create({
        trigger: "[data-movement]",
        start: "top 60%",
        end: "bottom bottom",
        onUpdate: (self) => {
          const p = self.progress;
          kairosState.explode = p < 0.8 ? Math.min(1, p / 0.3) : Math.max(0, 1 - (p - 0.8) / 0.2);
          setPart(Math.min(PARTS.length - 1, Math.floor((Math.max(0, p - 0.1) / 0.7) * PARTS.length)));
        },
        onLeave: () => (kairosState.explode = 0),
        onLeaveBack: () => (kairosState.explode = 0),
      });

      countUp(root.current!);
      fadeUp("[data-spec]", q("[data-specs]"), { stagger: 0.08 });
      fadeUp("[data-custom] > *", q("[data-custom]"), { stagger: 0.1 });
      fadeUp("[data-city]", q("[data-cities]"), { stagger: 0.06 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const pick =
    <T,>(set: (v: T) => void, key: "dial" | "metal" | "strap") =>
    (i: number) => {
      set(i as T);
      kairosState[key] = i;
    };
  const price = BASE + METALS[metal].price + STRAPS[strap].price + (engrave ? 11000 : 0);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="kairos" />
      <main ref={root} className="relative z-1 font-jp text-[#ecebe7]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>KAIROS — CALIBRE K-01</p>
          <h1 className="font-mincho text-[clamp(40px,6.6vw,112px)] leading-[1.35] font-extrabold" data-title data-intro>
            百九十の部品が、
            <br />
            一秒を刻む。
          </h1>
          <div className="flex max-w-[420px] flex-col gap-8 text-[15px] leading-[2] opacity-80" data-hero-sub>
            <p>カイロス（kairos）は、ギリシャ語で「その人にとっての大切な時間」。長野の工房で、一本ずつ組み上げる機械式時計です。</p>
            <Magnetic className="self-start">
              <a href="#custom" className="block rounded-full border border-[#d8b56a]/60 px-[34px] py-[16px] font-bold text-[#d8b56a] transition-colors hover:bg-[#d8b56a] hover:text-[#0b0b0c]">
                自分の一本をつくる
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="relative h-[460svh]" data-movement>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className="w-[min(100%,400px)]">
              <p className={eyebrow}>INSIDE THE MOVEMENT</p>
              <ul className="mt-6 flex flex-col gap-1">
                {PARTS.map((p, i) => (
                  <li key={p.n} className={`flex items-baseline gap-3 font-grotesk text-[13px] transition-opacity duration-500 ${i === part ? "opacity-100" : "opacity-35"}`}>
                    <span className="text-[#d8b56a]">{p.n}</span>
                    {p.en}
                  </li>
                ))}
              </ul>
              <AnimatePresence mode="wait">
                <motion.div key={part} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }}>
                  <h2 className="mt-8 font-mincho text-[clamp(36px,4vw,56px)] font-extrabold">{PARTS[part].title}</h2>
                  <p className="mt-4 leading-[2] opacity-80">{PARTS[part].body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <Crown />

        <section className="px-[7vw] py-[12vh]" data-specs>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,210px),1fr))] gap-px overflow-hidden rounded-[6px] border border-white/10 bg-white/10">
            {[
              { to: 190, unit: "", k: "部品点数" },
              { to: 28800, unit: "", k: "振動数 / 時" },
              { to: 72, unit: "h", k: "パワーリザーブ" },
              { to: 31, unit: "石", k: "ルビーの軸受け" },
            ].map((s) => (
              <div key={s.k} className="bg-[#0b0b0c]/90 p-8" data-spec>
                <p className="font-grotesk text-[clamp(40px,4vw,56px)] leading-none font-light">
                  <span data-to={s.to}>0</span>
                  <small className="ml-1 text-[16px] text-[#d8b56a]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-60">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="custom" className="px-[7vw] py-[14vh]">
          <div className={`max-w-[560px] p-[clamp(24px,3.4vw,44px)] ${panel}`} data-custom>
            <p className={eyebrow}>MADE TO ORDER</p>
            <h2 className={h2}>Your KAIROS</h2>
            {[
              { label: "文字盤", items: DIALS, value: dial, onPick: pick(setDial, "dial") },
              { label: "ケース", items: METALS, value: metal, onPick: pick(setMetal, "metal") },
              { label: "ベルト", items: STRAPS, value: strap, onPick: pick(setStrap, "strap") },
            ].map((g) => (
              <div key={g.label} className="mt-7">
                <p className="text-[13px] font-bold">
                  {g.label} <span className="ml-2 font-normal opacity-60">{g.items[g.value].name}</span>
                </p>
                <div className="mt-3 flex gap-3">
                  {g.items.map((it, i) => (
                    <button
                      key={it.id}
                      onClick={() => g.onPick(i)}
                      aria-label={it.name}
                      aria-pressed={g.value === i}
                      className={`size-11 rounded-full border border-white/20 transition-[box-shadow] ${g.value === i ? "shadow-[0_0_0_3px_#0b0b0c,0_0_0_5px_#d8b56a]" : ""}`}
                      style={{ background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${it.color} 60%, #fff), ${it.color} 60%)` }}
                    />
                  ))}
                </div>
              </div>
            ))}
            <label className="mt-7 flex flex-col gap-2">
              <span className="flex justify-between text-[13px] font-bold">
                裏ぶたの刻印（+¥11,000）
                <span className="font-normal opacity-50">{engrave.length} / 12</span>
              </span>
              <input
                value={engrave}
                onChange={(e) => setEngrave(e.target.value.slice(0, 12))}
                placeholder="例：2026.10.10"
                className="rounded-[4px] border border-white/15 bg-transparent px-4 py-3 font-serif text-[16px] tracking-[0.1em] outline-none focus:border-[#d8b56a]"
              />
            </label>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
              <AnimatePresence mode="popLayout">
                <motion.strong key={price} className="font-grotesk text-[34px] font-light" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                  ¥{price.toLocaleString()}
                </motion.strong>
              </AnimatePresence>
              <button className="rounded-full bg-[#d8b56a] px-7 py-3.5 font-bold text-[#0b0b0c]">ブティックで相談する</button>
            </div>
            <p className="mt-4 text-[12px] opacity-45">※ 選んだ組み合わせが、背景の時計に反映されます</p>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]" data-cities>
          <p className={eyebrow}>WORLD TIME</p>
          <h2 className={`${h2} mb-10`}>いま、世界は何時か</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4">
            {CITIES.map((c) => {
              const t = now ? timeIn(c.tz, now) : null;
              return (
                <div key={c.tz} className={`flex items-center gap-5 p-5 ${panel}`} data-city>
                  {t ? <MiniClock {...t} /> : <span className="size-[88px] rounded-full border border-white/10" />}
                  <div>
                    <p className="font-grotesk text-[11px] tracking-[0.2em] opacity-50">{c.en.toUpperCase()}</p>
                    <p className="mt-1 text-[15px] font-bold">{c.name}</p>
                    <p className="mt-1 font-grotesk text-[22px] font-light tabular-nums">{t ? `${String(t.h).padStart(2, "0")}:${String(t.m).padStart(2, "0")}` : "--:--"}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] opacity-70"
            iconClass="text-[28px] text-[#d8b56a]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            あなたの時間を、
            <br />
            刻みつづける。
          </h2>
          <Magnetic>
            <a href="#custom" className="block rounded-full bg-[#d8b56a] px-[40px] py-[20px] font-bold text-[#0b0b0c]">
              自分の一本をつくる
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の時計ブランドです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
