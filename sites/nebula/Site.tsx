"use client";

import { useCallback, useMemo, useRef, useState } from "react";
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
import { lenisRef } from "@/lib/scroll";
import { DESTINATIONS, nebulaState, resetNebulaState } from "./state";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const CLASSES = [
  { id: "eco", name: "エコノミー", base: 480, perks: ["相部屋キャビン（4名）", "展望デッキ利用", "船内食 1日3回"] },
  { id: "biz", name: "ビジネス", base: 1280, perks: ["個室キャビン", "専属コンシェルジュ", "寄港地ツアー込み"] },
  { id: "first", name: "ファースト", base: 3600, perks: ["全面ガラスのスイート", "船長との会食", "軌道上での船外散歩"] },
];

const STEPS = [
  { t: "オンライン相談", b: "専任のプランナーが、引いた航路と日程のご希望を伺います。所要30分。" },
  { t: "健康チェック", b: "提携クリニックでの簡単な健診。持病があっても多くの場合ご搭乗いただけます。" },
  { t: "3日間の訓練", b: "種子島の訓練センターで、無重力体験と緊急時の手順を学びます。" },
  { t: "出発", b: "専用ポートから打ち上げ。ご家族は管制室で見送ることができます。" },
];

const VOICES = [
  { who: "会社経営・52歳", route: "地球 → アンドロメダ外縁", text: "退任の記念に、妻と。仕事で見てきたどの景色よりも、静かで大きかった。" },
  { who: "エンジニア・34歳", route: "地球 → ケプラー186f → オリオン・ゲート", text: "客室から仕事を続けられて、2週間の旅でも休職せずに済みました。" },
  { who: "看護師・41歳", route: "地球 → カリーナ星雲", text: "訓練が丁寧で、高所恐怖症の私でも不安なく乗れました。窓の赤い谷は一生忘れません。" },
];

const FAQ = [
  { q: "寄港地はいくつまで選べますか？", a: "1回の航海で最大5か所です。寄港の順番によって航行日数が変わるため、プランナーが最短の順路もご提案します。" },
  { q: "仕事の連絡は取れますか？", a: "船内は光通信で地上とつながっており、ビデオ会議も可能です。ただし銀河外縁では遅延が数秒発生します。" },
  { q: "キャンセル料はかかりますか？", a: "出発の90日前までは無料です。それ以降は旅行代金の20〜50%を頂戴します。" },
  { q: "法人の研修旅行として利用できますか？", a: "はい。10名以上の貸切便や、船内での会議室利用を含む法人プランをご用意しています。" },
];

const kicker = "text-[12px] tracking-[0.3em] opacity-70";
const h2 = "font-jp text-[clamp(32px,4.6vw,72px)] leading-[1.3] font-bold";
const glass = "rounded-[24px] border border-white/15 bg-[linear-gradient(160deg,rgba(255,255,255,0.08),rgba(255,255,255,0.02))] backdrop-blur-[16px]";

const fmtLy = (n: number) => (n >= 10000 ? `${(n / 10000).toLocaleString("ja-JP", { maximumFractionDigits: 1 })}万` : n.toLocaleString("ja-JP"));

// 航路から、便名とバーコードの縞を決まった形で作る（同じ航路なら同じ券面になる）
function hashRoute(route: number[]) {
  let h = 2166136261;
  for (const r of route) h = Math.imul(h ^ (r + 7), 16777619);
  return h >>> 0;
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [route, setRoute] = useState<number[]>([]);
  const [cls, setCls] = useState("biz");
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<"idle" | "warp" | "arrived">("idle");

  const toggle = useCallback((i: number) => {
    setRoute((r) => (r.includes(i) ? r.filter((x) => x !== i) : r.length >= 5 ? r : [...r, i]));
  }, []);

  const totals = useMemo(() => {
    const ly = route.reduce((s, i) => s + DESTINATIONS[i].ly, 0);
    const days = route.reduce((s, i) => s + DESTINATIONS[i].days, 0) + Math.max(0, route.length - 1) * 2;
    return { ly, days };
  }, [route]);

  const c = CLASSES.find((x) => x.id === cls)!;
  // 基本料金に、寄港地の数と銀河の外へ出るかどうかで倍率をかける
  const fare = route.length ? Math.round(c.base * (1 + (route.length - 1) * 0.35) * (route.includes(4) ? 2.2 : 1)) : 0;
  const code = hashRoute(route);
  const flight = `NV-${String(code % 9000 + 1000)}`;
  const bars = useMemo(() => Array.from({ length: 44 }, (_, i) => ((code >>> (i % 29)) & 3) + 1), [code]);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.6, delay: 0.3 });
      gsap.from("[data-hero-meta] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 1.2, duration: 1 });
      gsap.to("[data-hero]", {
        opacity: 0,
        scale: 0.92,
        filter: "blur(10px)",
        scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true },
      });
      scrubWords(q("[data-manifesto]"));

      // 星図の節：入ってすぐ真上の視点へ移り、出る手前で元へ戻る
      ScrollTrigger.create({
        trigger: "[data-chart]",
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const p = self.progress;
          nebulaState.chart = gsap.utils.clamp(0, 1, Math.min((p - 0.12) / 0.16, (0.88 - p) / 0.16));
        },
        onLeave: () => (nebulaState.chart = 0),
        onLeaveBack: () => (nebulaState.chart = 0),
      });
      gsap.from("[data-chart-panel]", { x: -60, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: "[data-chart]", start: "top 40%" } });

      fadeUp("[data-ticket]", q("[data-tickets]"), { stagger: 0.12 });
      fadeUp("[data-step]", q("[data-steps]"), { stagger: 0.15 });
      gsap.from("[data-step-line]", { scaleY: 0, transformOrigin: "top", ease: "none", scrollTrigger: { trigger: "[data-steps]", start: "top 70%", end: "bottom 60%", scrub: true } });
      fadeUp("[data-voice]", q("[data-voices]"), { stagger: 0.15 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      return resetNebulaState;
    },
    { scope: root }
  );

  const launch = () => {
    if (!route.length || phase !== "idle") return;
    setPhase("warp");
    lenisRef.current?.stop();
    const o = { w: 0.0001 };
    gsap.to(o, {
      w: 1,
      duration: 2.2 + route.length * 1.1,
      ease: "power2.inOut",
      onUpdate: () => (nebulaState.warp = o.w),
      onComplete: () => {
        setPhase("arrived");
        gsap.delayedCall(2.6, () => {
          nebulaState.warp = 0;
          setPhase("idle");
          lenisRef.current?.start();
        });
      },
    });
  };

  const last = route.length ? DESTINATIONS[route[route.length - 1]] : null;

  return (
    <SmoothScroll>
      <Scene route={route} onToggle={toggle} />
      <SiteChrome slug="nebula" />

      {/* ワープ中は本文を隠し、到着したら行き先を大きく出す */}
      <AnimatePresence>
        {phase === "arrived" && last && (
          <motion.div
            className="pointer-events-none fixed inset-0 z-50 grid place-items-center text-center font-jp text-white"
            initial={{ opacity: 0, scale: 1.2 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div>
              <p className="font-grotesk text-[12px] tracking-[0.5em] opacity-70">ARRIVED — {flight}</p>
              <p className="mt-4 text-[clamp(40px,7vw,120px)] font-bold [text-shadow:0_0_40px_var(--hue)]" style={{ "--hue": last.hue } as React.CSSProperties}>
                {last.jp}
              </p>
              <p className="mt-2 text-[15px] opacity-80">
                {fmtLy(totals.ly)}光年、{totals.days}日間の旅でした。
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.main
        ref={root}
        className="relative z-1 font-jp text-[#f1ecff]"
        animate={{ opacity: phase === "idle" ? 1 : 0 }}
        transition={{ duration: 0.6 }}
        style={{ pointerEvents: phase === "idle" ? undefined : "none" }}
      >
        <section className="flex h-svh flex-col items-center justify-center gap-8 text-center" data-hero>
          <p className={kicker}>2031年創業 — 民間初の銀河間クルーズ</p>
          <h1
            className="font-syne text-[clamp(64px,14.5vw,280px)] leading-[0.85] font-extrabold tracking-[-0.05em] text-white [text-shadow:0_0_40px_rgba(190,150,255,0.55)]"
            data-title
            data-intro
          >
            NEBULA
          </h1>
          <div className="flex flex-wrap justify-center gap-12 text-[15px] tracking-[0.2em]" data-hero-meta>
            <span>銀河の中心へ、あなたを。</span>
            <span>スクロールで出発 ↓</span>
          </div>
        </section>

        <section className="grid min-h-svh place-items-center px-[8vw] py-[10vh]">
          <p className="max-w-[1100px] text-[clamp(26px,4.2vw,64px)] leading-normal font-bold" data-manifesto>
            私たちは、星を眺める時代を終わらせる。 決まったツアーはありません。 行き先は、あなたが星図に線を引いて決める。
          </p>
        </section>

        {/* 星図：カメラが銀河の真上へ回り、星をクリックして航路を引く */}
        <section className="relative h-[260svh]" data-chart>
          <div className="pointer-events-none sticky top-0 flex h-svh items-center px-[5vw] max-md:items-end max-md:pb-20">
            <div className={`pointer-events-auto w-[min(400px,100%)] p-7 ${glass} bg-[rgba(10,4,30,0.55)]`} data-chart-panel>
              <p className={kicker}>STAR CHART — 星図</p>
              <h2 className="mt-3 text-[clamp(24px,2.4vw,34px)] leading-[1.4] font-bold">
                星をクリックして、
                <br />
                航路を引く。
              </h2>
              <p className="mt-2 text-[13px] leading-[1.8] opacity-65">地球（水色の光）から、選んだ順に寄港します。最大5か所まで。</p>
              <ul className="mt-5 flex flex-col gap-1.5">
                {DESTINATIONS.map((d, i) => {
                  const n = route.indexOf(i);
                  return (
                    <li key={d.en}>
                      <button
                        onClick={() => toggle(i)}
                        onPointerEnter={() => (nebulaState.hover = i)}
                        onPointerLeave={() => (nebulaState.hover = -1)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${n >= 0 ? "border-white/40 bg-white/10" : "border-white/10 hover:bg-white/5"}`}
                      >
                        <span
                          className="grid size-6 shrink-0 place-items-center rounded-full font-grotesk text-[11px] font-bold text-[#0b0620]"
                          style={{ background: n >= 0 ? d.hue : "transparent", boxShadow: `inset 0 0 0 1.5px ${d.hue}` }}
                        >
                          {n >= 0 ? n + 1 : ""}
                        </span>
                        <span className="flex-1 text-[14px] font-bold">{d.jp}</span>
                        <span className="font-grotesk text-[11px] opacity-60">{fmtLy(d.ly)}光年</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-5 grid grid-cols-[auto_1fr_auto] gap-5 border-t border-white/15 pt-4">
                <div>
                  <p className="text-[10px] tracking-[0.2em] opacity-55">寄港</p>
                  <p className="font-syne text-[24px] font-bold whitespace-nowrap tabular-nums">{route.length}</p>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.2em] opacity-55">総距離（光年）</p>
                  <p className="font-syne text-[24px] font-bold whitespace-nowrap tabular-nums">{fmtLy(totals.ly)}</p>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.2em] opacity-55">航行日数</p>
                  <p className="font-syne text-[24px] font-bold whitespace-nowrap tabular-nums">{totals.days}</p>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => setRoute([])} disabled={!route.length} className="rounded-full border border-white/25 px-4 py-2 text-[12px] disabled:opacity-30">
                  航路を消す
                </button>
                <a href="#ticket" className={`rounded-full bg-white px-4 py-2 text-[12px] font-bold text-[#1a0b3d] ${route.length ? "" : "pointer-events-none opacity-30"}`}>
                  搭乗券をつくる ↓
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 搭乗券：クラスを選ぶと、引いた航路が券面に刷られる */}
        <section id="ticket" className="px-[8vw] py-[14vh]" data-tickets>
          <p className={kicker}>搭乗券</p>
          <h2 className={`${h2} mt-4 mb-10`}>引いた航路が、そのまま券になる。</h2>
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.4fr]">
            <div className="flex flex-col gap-3" data-ticket>
              {CLASSES.map((k) => (
                <button
                  key={k.id}
                  onClick={() => setCls(k.id)}
                  className={`p-6 text-left transition-[border-color,box-shadow] ${glass} ${cls === k.id ? "border-[#b69cff] shadow-[0_0_40px_rgba(150,110,255,0.35)]" : ""}`}
                >
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-[20px] font-bold">{k.name}</h3>
                    <span className="font-syne text-[22px]">¥{k.base.toLocaleString()}万〜</span>
                  </div>
                  <p className="mt-2 text-[13px] opacity-70">{k.perks.join(" ／ ")}</p>
                </button>
              ))}
              <label className="mt-2 flex flex-col gap-2 text-[12px] tracking-[0.2em] opacity-80">
                搭乗者のお名前（ローマ字）
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z ]/g, "").slice(0, 22))}
                  placeholder="TARO NEBULA"
                  className="rounded-xl border border-white/20 bg-white/5 px-4 py-3 font-grotesk text-[16px] tracking-[0.15em] outline-none focus:border-[#b69cff]"
                />
              </label>
            </div>

            <div className="relative flex overflow-hidden rounded-[24px] bg-[#f4efff] text-[#1a0b3d] shadow-[0_30px_80px_rgba(120,80,255,0.35)] max-sm:flex-col" data-ticket>
              <div className="flex flex-1 flex-col gap-5 p-7">
                <div className="flex items-center justify-between">
                  <span className="font-syne text-[20px] font-extrabold tracking-[-0.02em]">NEBULA VOYAGE</span>
                  <span className="rounded-full bg-[#1a0b3d] px-3 py-1 font-grotesk text-[11px] tracking-[0.2em] text-white">{c.name}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                  <span>地球</span>
                  {route.length ? (
                    route.map((i) => (
                      <span key={i} className="flex items-center gap-2">
                        <span className="opacity-40">→</span>
                        <span style={{ color: DESTINATIONS[i].hue }} className="[text-shadow:0_0_1px_#1a0b3d]">
                          {DESTINATIONS[i].jp}
                        </span>
                      </span>
                    ))
                  ) : (
                    <span className="text-[13px] font-normal opacity-50">→ 星図で航路を引いてください</span>
                  )}
                </div>
                <dl className="grid grid-cols-3 gap-4 border-y border-dashed border-[#1a0b3d]/25 py-4 font-grotesk">
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] opacity-55">PASSENGER</dt>
                    <dd className="mt-1 truncate text-[14px] font-bold">{name || "TARO NEBULA"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] opacity-55">FLIGHT</dt>
                    <dd className="mt-1 text-[14px] font-bold">{route.length ? flight : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] tracking-[0.2em] opacity-55">DAYS</dt>
                    <dd className="mt-1 text-[14px] font-bold">{totals.days || "—"}</dd>
                  </div>
                </dl>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] opacity-60">旅行代金（1名・税込）</p>
                    <p className="font-syne text-[clamp(32px,4vw,52px)] leading-none font-bold tabular-nums">{fare ? `¥${fare.toLocaleString()}万` : "—"}</p>
                  </div>
                  <div className="flex h-12 items-stretch gap-[2px]" aria-hidden>
                    {bars.map((b, i) => (
                      <i key={i} className="bg-[#1a0b3d]" style={{ width: b }} />
                    ))}
                  </div>
                </div>
              </div>
              {/* ミシン目の半券 */}
              <div className="relative flex w-[150px] flex-col items-center justify-center gap-4 border-l-2 border-dashed border-[#1a0b3d]/25 bg-[#e8deff] p-5 max-sm:w-full max-sm:border-t-2 max-sm:border-l-0">
                <span className="absolute -top-3 -left-3 size-6 rounded-full bg-[#0b0620] max-sm:hidden" />
                <span className="absolute -bottom-3 -left-3 size-6 rounded-full bg-[#0b0620] max-sm:hidden" />
                <span className="font-grotesk text-[10px] tracking-[0.3em] opacity-60">GATE</span>
                <span className="font-syne text-[40px] leading-[1.2] font-extrabold">T7</span>
                <button
                  onClick={launch}
                  disabled={!route.length}
                  className="rounded-full bg-[#1a0b3d] px-4 py-3 text-[13px] font-bold whitespace-nowrap text-white shadow-[0_0_30px_rgba(123,92,255,0.6)] transition-transform hover:scale-105 disabled:opacity-30"
                >
                  ワープで出発
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="px-[8vw] py-[14vh]">
          <p className={kicker}>ご搭乗までの流れ</p>
          <h2 className={`${h2} mt-4 mb-14`}>
            宇宙が初めてでも、
            <br />
            3か月で準備は整います。
          </h2>
          <ol className="relative flex max-w-[760px] flex-col gap-12 pl-14" data-steps>
            <span className="absolute top-2 bottom-2 left-[15px] w-px bg-[linear-gradient(#7b5cff,#ff7ad9)]" data-step-line />
            {STEPS.map((s, i) => (
              <li key={s.t} className="relative" data-step>
                <span className="absolute top-0 -left-14 grid size-8 place-items-center rounded-full bg-[#7b5cff] font-grotesk text-[13px] font-bold shadow-[0_0_20px_#7b5cff]">
                  {i + 1}
                </span>
                <h3 className="text-[22px] font-bold">{s.t}</h3>
                <p className="mt-2 leading-[1.9] opacity-75">{s.b}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="px-[8vw] py-[14vh]" data-voices>
          <p className={kicker}>乗客の声</p>
          <h2 className={`${h2} mt-4 mb-12`}>みんなが引いた航路。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6">
            {VOICES.map((v) => (
              <figure key={v.who} className={`flex flex-col gap-5 p-8 ${glass}`} data-voice>
                <p className="font-grotesk text-[12px] tracking-[0.15em] text-[#ffb3e6]">{v.route}</p>
                <blockquote className="text-[17px] leading-[1.9]">「{v.text}」</blockquote>
                <figcaption className="mt-auto text-[13px] opacity-60">— {v.who}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[8vw] py-[14vh]" data-faqs>
          <p className={kicker}>よくあるご質問</p>
          <h2 className={`${h2} mt-4 mb-10`}>出発前の不安に、お答えします。</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/20 last:border-b"
            buttonClass="py-6 text-[clamp(17px,1.6vw,21px)] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="font-grotesk text-[28px] text-[#b69cff]"
          />
        </section>

        <section className="flex min-h-svh flex-col items-center justify-center gap-12 px-[6vw] text-center">
          <h2 className="text-[clamp(40px,6.4vw,110px)] leading-[1.25] font-bold">
            銀河の中心で、
            <br />
            お待ちしています。
          </h2>
          <Magnetic>
            <button className="rounded-full bg-white px-11 py-[22px] text-[16px] font-bold text-[#1a0b3d] shadow-[0_0_60px_rgba(180,140,255,0.6)]">
              この航路で相談を予約する →
            </button>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のサービスです</p>
        </section>
      </motion.main>
    </SmoothScroll>
  );
}
