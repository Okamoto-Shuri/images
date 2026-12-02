"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { countUp } from "@/lib/anim";
import { COLORS, PLANS, STICKERS, aeroState } from "./state";

gsap.registerPlugin(ScrollTrigger);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const glass = "rounded-[28px] border border-white/70 bg-white/35 shadow-[0_20px_60px_rgba(30,120,200,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl";
const now = () => performance.now() / 1000;

/** つやのあるジェルのボタン。上半分に光の帯を重ねる */
function Gel({ children, onClick, tone = "blue", className = "", disabled }: { children: ReactNode; onClick?: () => void; tone?: "blue" | "pink" | "green"; className?: string; disabled?: boolean }) {
  const bg = { blue: "from-[#8fe6ff] to-[#1c86dc]", pink: "from-[#ffb3d6] to-[#ff3f8e]", green: "from-[#c8f59a] to-[#3cb43a]" }[tone];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative overflow-hidden rounded-full bg-linear-to-b ${bg} px-7 py-3.5 font-rounded text-[15px] font-extrabold text-white shadow-[0_8px_20px_rgba(20,110,200,0.35),inset_0_-3px_6px_rgba(0,0,0,0.12)] [text-shadow:0_1px_2px_rgba(0,60,120,0.4)] transition-transform before:absolute before:inset-x-3 before:top-[2px] before:h-[46%] before:rounded-full before:bg-linear-to-b before:from-white/85 before:to-white/10 hover:scale-[1.04] active:scale-[0.97] disabled:opacity-50 ${className}`}
    >
      <span className="relative">{children}</span>
    </button>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [color, setColor] = useState<string>(COLORS[0].hex);
  const [to, setTo] = useState(aeroState.to);
  const [text, setText] = useState(aeroState.text);
  const [stickers, setStickers] = useState<typeof aeroState.stickers>([]);
  const [sent, setSent] = useState(false);
  const [plan, setPlan] = useState<(typeof PLANS)[number]["key"]>("umi");
  const [family, setFamily] = useState(1);

  useEffect(() => {
    const m = () => setCompact(window.innerWidth < 900);
    m();
    window.addEventListener("resize", m);
    aeroState.open = 0;
    aeroState.mode = "boot";
    return () => window.removeEventListener("resize", m);
  }, []);
  useEffect(() => {
    aeroState.color = color;
  }, [color]);
  useEffect(() => {
    aeroState.to = to;
    aeroState.text = text;
    aeroState.stickers = stickers;
  }, [to, text, stickers]);

  useGSAP(
    () => {
      // 開く
      let booted = false;
      gsap.timeline({
        scrollTrigger: {
          trigger: "[data-hero]",
          start: "top top",
          end: "+=140%",
          pin: true,
          scrub: 0.6,
          onUpdate: (s) => {
            aeroState.open = s.progress;
            if (s.progress > 0.7 && !booted) {
              booted = true;
              aeroState.mode = "boot";
              aeroState.modeAt = now();
            }
            if (s.progress < 0.3) booted = false;
          },
        },
      }).to("[data-hero-copy]", { y: -60, autoAlpha: 0, duration: 0.5 }, 0.45);

      const zone = (sel: string, on: () => void, off: () => void) =>
        ScrollTrigger.create({ trigger: sel, start: "top 55%", end: "bottom 45%", onToggle: (s) => (s.isActive ? on() : off()) });
      zone(
        "[data-colors]",
        () => gsap.to(aeroState, { spin: 1, duration: 0.6 }),
        () => gsap.to(aeroState, { spin: 0, duration: 0.6 }),
      );
      zone(
        "[data-mail]",
        () => {
          gsap.to(aeroState, { front: 1, duration: 0.8 });
          if (aeroState.mode === "menu" || aeroState.mode === "boot") ((aeroState.mode = "mail"), (aeroState.modeAt = now()));
        },
        () => {
          gsap.to(aeroState, { front: 0, duration: 0.8 });
          if (aeroState.mode === "mail") ((aeroState.mode = "menu"), (aeroState.modeAt = now()));
        },
      );
      zone(
        "[data-plans]",
        () => gsap.to(aeroState, { away: 1, duration: 0.9, ease: "power2.inOut" }),
        () => gsap.to(aeroState, { away: 0, duration: 0.9, ease: "power2.inOut" }),
      );

      gsap.from("[data-hero-copy] > *", { y: 40, opacity: 0, stagger: 0.1, duration: 1.1, ease: "back.out(1.6)", delay: 0.3 });
      gsap.utils.toArray<HTMLElement>("[data-pop]").forEach((el) =>
        gsap.from(el, { scale: 0.85, y: 40, opacity: 0, duration: 0.9, ease: "back.out(1.7)", scrollTrigger: { trigger: el, start: "top 85%" } }),
      );
      countUp(root.current!);
      // 雲はゆっくり流れつづける
      gsap.utils.toArray<HTMLElement>("[data-cloud]").forEach((c, i) => gsap.to(c, { xPercent: 60, duration: 40 + i * 12, ease: "none", repeat: -1, yoyo: true }));
    },
    { scope: root },
  );

  const addSticker = (c: string) => {
    if (stickers.length >= 12) return;
    setSent(false);
    setStickers((s) => [...s, { c, x: 30 + Math.random() * 180, y: 130 + Math.random() * 170, s: 0.8 + Math.random() * 0.7 }]);
  };
  const send = () => {
    setSent(true);
    aeroState.mode = "sent";
    aeroState.modeAt = now();
    window.setTimeout(() => {
      if (aeroState.mode === "sent") ((aeroState.mode = "mail"), (aeroState.modeAt = now()));
      setSent(false);
    }, 3200);
  };

  const p = PLANS.find((x) => x.key === plan)!;
  const discount = family >= 2 ? 550 : 0;
  const per = p.price - discount;
  const total = per * family;

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="sorairo" tone="light" />
        {/* 空（いちばん奥） */}
        <div className="fixed inset-0 -z-10 bg-linear-to-b from-[#3aa8f5] via-[#9bdcff] to-[#e8fbff]" aria-hidden>
          <div className="absolute -top-[20vw] -left-[10vw] size-[60vw] rounded-full bg-[radial-gradient(circle,rgba(255,255,240,0.95),rgba(255,255,255,0)_60%)]" />
          {[
            [8, 18, 30, 8],
            [55, 10, 36, 9],
            [30, 40, 26, 7],
            [70, 52, 30, 8],
            [-5, 64, 34, 9],
          ].map(([l, t, w, h], i) => (
            <div key={i} data-cloud className="absolute rounded-full bg-white/80 blur-2xl" style={{ left: `${l}vw`, top: `${t}vh`, width: `${w}vw`, height: `${h}vw` }} />
          ))}
          <div className="absolute inset-x-[-20vw] bottom-[-38vw] h-[60vw] rounded-[50%] bg-[radial-gradient(ellipse_at_50%_20%,#b6f07a,#4fb83a_60%,#2f8f2a)] shadow-[0_-10px_60px_rgba(80,200,80,0.35)]" />
        </div>
        <Scene compact={compact} />

        <div ref={root} className="relative z-10 font-rounded text-[#0d3a5c]">
          {/* ヒーロー */}
          <section data-hero className="relative h-svh">
            <div data-hero-copy className="absolute top-[18vh] left-[6vw] max-w-[520px] max-[899px]:top-[88px] max-[899px]:right-5 max-[899px]:left-5">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/50 px-3 py-1 text-[12px] font-extrabold backdrop-blur">
                <span className="size-2 rounded-full bg-[#3cd46a] shadow-[0_0_8px_#3cd46a]" /> 5G ・ 全国人口カバー率 99.9%
              </p>
              <h1 className="mt-5 bg-linear-to-b from-white via-[#bfeeff] to-[#1c86dc] bg-clip-text text-[clamp(52px,7.5vw,112px)] leading-[1.02] font-extrabold tracking-[-0.02em] text-transparent drop-shadow-[0_4px_0_rgba(10,90,170,0.35)] [-webkit-text-stroke:1.5px_rgba(255,255,255,0.9)]">
                そらいろ
                <br />
                モバイル
              </h1>
              <p className="mt-5 text-[clamp(17px,1.7vw,22px)] font-extrabold drop-shadow-[0_1px_0_#fff]">空みたいに、ずっとつながる。</p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Gel>いますぐ申し込む</Gel>
                <p className="text-[12px] font-extrabold opacity-80">↓ スクロールで、ひらく</p>
              </div>
            </div>
          </section>

          {/* 色 */}
          <section data-colors className="relative flex min-h-svh items-center px-[6vw] py-[14vh]">
            <div data-pop className={`w-full max-w-[520px] p-8 ${glass}`}>
              <p className="text-[12px] font-extrabold tracking-[0.3em] text-[#1c86dc]">SKELETON COLORS</p>
              <h2 className="mt-3 text-[clamp(30px,3.6vw,48px)] leading-[1.2] font-extrabold">透けるボディ、6色。</h2>
              <p className="mt-4 text-[14px] leading-[1.95] font-medium">中の基板まで見えるスケルトン。光にかざすと、色が机に落ちます。</p>
              <div className="mt-8 grid grid-cols-3 gap-5">
                {COLORS.map((c) => (
                  <button key={c.key} onClick={() => setColor(c.hex)} aria-pressed={color === c.hex} className="group flex flex-col items-center gap-2">
                    <span
                      className={`relative size-16 overflow-hidden rounded-full transition-transform duration-300 group-hover:scale-110 ${color === c.hex ? "scale-110 ring-4 ring-white" : ""}`}
                      style={{ background: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${c.hex} 45%, ${c.hex} 70%, rgba(0,0,0,0.25) 100%)`, boxShadow: `0 10px 24px ${c.hex}88, inset 0 -6px 12px rgba(0,0,0,0.12)` }}
                    >
                      <span className="absolute inset-x-3 top-1.5 h-5 rounded-full bg-white/70 blur-[1px]" />
                    </span>
                    <span className="text-[12px] font-extrabold">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* デコメ */}
          <section data-mail className="relative flex min-h-svh items-center px-[6vw] py-[14vh]">
            <div data-pop className={`w-full max-w-[520px] p-8 ${glass}`}>
              <p className="text-[12px] font-extrabold tracking-[0.3em] text-[#ff3f8e]">DECO MAIL</p>
              <h2 className="mt-3 text-[clamp(30px,3.6vw,48px)] leading-[1.2] font-extrabold">きらきらを、送ろう。</h2>
              <p className="mt-3 text-[14px] leading-[1.9] font-medium">書いた文字とスタンプが、そのままケータイの画面に映ります。</p>
              <label className="mt-6 block text-[12px] font-extrabold" htmlFor="sr-to">
                宛先
              </label>
              <input id="sr-to" value={to} maxLength={10} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-2xl border border-white/80 bg-white/70 px-4 py-2.5 text-[15px] font-extrabold outline-none focus:ring-4 focus:ring-[#ff8ac2]/40" />
              <label className="mt-4 block text-[12px] font-extrabold" htmlFor="sr-text">
                本文（40文字まで）
              </label>
              <textarea id="sr-text" value={text} maxLength={40} rows={2} onChange={(e) => setText(e.target.value)} className="mt-1 w-full resize-none rounded-2xl border border-white/80 bg-white/70 px-4 py-2.5 text-[15px] font-extrabold outline-none focus:ring-4 focus:ring-[#ff8ac2]/40" />
              <p className="mt-4 text-[12px] font-extrabold">スタンプ（{stickers.length}/12）</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {STICKERS.map((s) => (
                  <motion.button key={s} whileTap={{ scale: 0.8, rotate: -15 }} onClick={() => addSticker(s)} className="size-11 rounded-2xl border border-white/80 bg-white/70 text-[22px] shadow-[0_4px_10px_rgba(255,80,150,0.15)] hover:bg-white">
                    {s}
                  </motion.button>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Gel tone="pink" onClick={send} disabled={sent}>
                  {sent ? "送信しました ♪" : "送信する"}
                </Gel>
                <button onClick={() => setStickers([])} className="text-[13px] font-extrabold underline decoration-2 underline-offset-4 opacity-70 hover:opacity-100">
                  スタンプを消す
                </button>
              </div>
            </div>
          </section>

          {/* 料金 */}
          <section data-plans className="relative px-[6vw] py-[14vh]">
            <div data-pop className="max-w-[640px]">
              <p className="text-[12px] font-extrabold tracking-[0.3em] text-[#1c86dc]">PLANS</p>
              <h2 className="mt-3 text-[clamp(30px,3.6vw,48px)] leading-[1.2] font-extrabold drop-shadow-[0_1px_0_#fff]">3つの空から、えらぶ。</h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {PLANS.map((x, i) => (
                <button
                  key={x.key}
                  data-pop
                  onClick={() => setPlan(x.key)}
                  aria-pressed={plan === x.key}
                  className={`relative overflow-hidden p-7 text-left transition-transform duration-300 hover:-translate-y-1 ${glass} ${plan === x.key ? "ring-4 ring-white" : ""}`}
                >
                  <span className="absolute -top-10 -right-10 size-32 rounded-full opacity-60 blur-xl" style={{ background: ["#9be7ff", "#7fd0ff", "#b9a4ff"][i] }} />
                  <p className="relative text-[13px] font-extrabold opacity-70">{x.body}</p>
                  <h3 className="relative mt-2 text-[34px] font-extrabold">{x.name}</h3>
                  <p className="relative mt-1 text-[22px] font-extrabold text-[#1c86dc]">{x.gb}</p>
                  <p className="relative mt-5 text-[34px] leading-none font-extrabold">
                    ¥{x.price.toLocaleString()}
                    <span className="text-[13px]">/月</span>
                  </p>
                </button>
              ))}
            </div>
            <div data-pop className={`mt-6 flex flex-wrap items-center justify-between gap-6 p-7 ${glass}`}>
              <div className="min-w-[240px] flex-1">
                <label htmlFor="sr-family" className="text-[13px] font-extrabold">
                  家族で使う人数：{family}人 {family >= 2 && <span className="ml-2 rounded-full bg-[#ff3f8e] px-2 py-0.5 text-[11px] text-white">家族割 −¥550/人</span>}
                </label>
                <input id="sr-family" type="range" min={1} max={5} value={family} onChange={(e) => setFamily(Number(e.target.value))} className="mt-3 w-full accent-[#1c86dc]" />
              </div>
              <div className="text-right">
                <p className="text-[13px] font-extrabold opacity-70">
                  「{p.name}」{family}人ぶん ・ 1人 ¥{per.toLocaleString()}
                </p>
                <p className="text-[clamp(36px,4vw,52px)] leading-none font-extrabold">
                  ¥{total.toLocaleString()}
                  <span className="text-[14px]">/月</span>
                </p>
              </div>
            </div>
          </section>

          {/* 最後 */}
          <section className="relative flex min-h-[80svh] flex-col items-center justify-center px-[6vw] py-[14vh] text-center">
            <p className="text-[12px] font-extrabold tracking-[0.3em]">COVERAGE</p>
            <p className="mt-4 text-[clamp(64px,10vw,150px)] leading-none font-extrabold text-white drop-shadow-[0_6px_0_rgba(10,90,170,0.35)]">
              <span data-to="99.9" data-dec="1">
                99.9
              </span>
              %
            </p>
            <p className="mt-4 text-[18px] font-extrabold drop-shadow-[0_1px_0_#fff]">空の下なら、どこでも。</p>
            <p className="mt-2 text-[13px] font-bold opacity-75">シャボン玉は、押すとはじけます。</p>
            <div className="mt-8">
              <Gel tone="green">お近くのショップをさがす</Gel>
            </div>
            <p className="mt-12 text-[11px] font-bold opacity-60">※ 架空の通信会社です。料金・エリアもすべて架空です</p>
          </section>
          <div className="h-[80px]" />
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
