"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { countUp, fadeUp } from "@/lib/anim";
import { lenisRef } from "@/lib/scroll";
import { bbox, poly, spiky } from "./art";
import { FAQ, GENRES, PAGE, PANELS, PLANS, SFX_PRESETS, SFX_STYLES, WORKS, type Genre, type SfxStyle } from "./data";
import { Cover, CoverBack, MangaPage } from "./Page";
import SfxPreview from "./Sfx";
import WorkCover from "./WorkCover";
import Yonkoma from "./Yonkoma";

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, Flip);

const BOXES = PANELS.map((p) => bbox(p.pts));
// タイムライン上の位置。表紙をめくってページ全体 → 各コマ（寄る 1 + 読む 0.9）→ 最後にもう一度ページ全体
const T0 = 1.3;
const STEP = 1.9;
const panelAt = (i: number) => T0 + i * STEP;
const T_END = panelAt(PANELS.length) + 1.1;
const RANKED = [...WORKS].sort((a, b) => b.readers - a.readers);

type Cam = "hero" | "full" | number;

// ページの左上を原点に、translate → scale の順で動かす。p の点は画面の x + p * scale に来る
function cam(k: Cam) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const wide = w >= 900;
  let s: number;
  let cx: number;
  let cy: number;
  let b = { x: 0, y: 0, w: PAGE.w, h: PAGE.h };
  if (k === "hero") {
    s = wide ? Math.min((w * 0.4) / PAGE.w, (h * 0.8) / PAGE.h) : Math.min((w * 0.66) / PAGE.w, (h * 0.46) / PAGE.h);
    cx = wide ? w * 0.7 : w / 2;
    cy = wide ? h * 0.52 : h * 0.68;
  } else if (k === "full") {
    s = Math.min((w * 0.9) / PAGE.w, (h * 0.8) / PAGE.h);
    cx = w / 2;
    cy = h * 0.5;
  } else {
    b = BOXES[k];
    s = Math.min((w * 0.94) / b.w, (h * 0.7) / b.h, 3.2);
    cx = w / 2;
    cy = h * 0.46;
  }
  return { x: cx - (b.x + b.w / 2) * s, y: cy - (b.y + b.h / 2) * s, scale: s };
}
const camVars = (k: Cam) => ({ x: () => cam(k).x, y: () => cam(k).y, scale: () => cam(k).scale });

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const [active, setActive] = useState(-1);
  const [genre, setGenre] = useState<(typeof GENRES)[number]>("すべて");
  const [sfx, setSfx] = useState("ドドドド");
  const [sfxStyle, setSfxStyle] = useState<SfxStyle>("impact");
  const [yearly, setYearly] = useState(false);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelectorAll(s);
      const page = root.current!.querySelector<HTMLElement>("[data-page]")!;
      gsap.set(page, { transformOrigin: "0 0", ...cam("hero") });

      const tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: {
          trigger: "[data-read]",
          start: "top top",
          end: "+=1500%",
          pin: "[data-stage]",
          scrub: 0.7,
          invalidateOnRefresh: true,
          snap: { snapTo: "labels", inertia: false, duration: { min: 0.3, max: 1 }, delay: 0.1, ease: "power2.inOut" },
        },
        onUpdate: () => {
          const t = tl.time();
          let i = Math.floor((t - T0 - 0.5) / STEP);
          if (t < T0 + 0.5 || i >= PANELS.length) i = -1;
          setActive((a) => (a === i ? a : i));
        },
      });

      // 表紙をめくり、ページ全体を見せる
      tl.addLabel("cover", 0)
        .fromTo(page, camVars("hero"), { ...camVars("full"), duration: 1, immediateRender: false }, 0)
        .to("[data-cover]", { rotationY: 180, duration: 1, ease: "power2.inOut" }, 0)
        .to("[data-cover]", { autoAlpha: 0, duration: 0.15 }, 0.9)
        .to("[data-hero]", { autoAlpha: 0, x: -40, duration: 0.35 }, 0)
        .addLabel("page", 1.05);

      // コマを1つずつ読む
      const at = (sel: string) => q(sel).length > 0;
      PANELS.forEach((_, i) => {
        const T = panelAt(i);
        const r = `[data-r="${i}"]`;
        tl.fromTo(page, camVars(i === 0 ? "full" : i - 1), { ...camVars(i), duration: 1, immediateRender: false }, T);
        tl.fromTo(r, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: "none" }, T + 0.6);
        if (at(`${r} [data-lines]`)) tl.fromTo(`${r} [data-lines]`, { opacity: 0, scale: 1.3, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.45, ease: "power3.out" }, T + 0.65);
        if (at(`${r} [data-ink]`)) tl.fromTo(`${r} [data-ink]`, { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.45, stagger: 0.08, ease: "power1.inOut" }, T + 0.7);
        if (at(`${r} [data-pop]`)) tl.fromTo(`${r} [data-pop]`, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.35, stagger: 0.1, ease: "back.out(2.2)" }, T + 0.85);
        if (at(`[data-bubble="${i}"]`)) tl.fromTo(`[data-bubble="${i}"]`, { scale: 0.2, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.3, stagger: 0.12, ease: "back.out(1.8)" }, T + 1.0);
        tl.addLabel(`p${i}`, T + 1.45);
      });

      // 最後に引いて、読み終えたページを見せる
      const TE = panelAt(PANELS.length);
      tl.fromTo(page, camVars(PANELS.length - 1), { ...camVars("full"), duration: 1, immediateRender: false }, TE);
      tl.fromTo("[data-tsuzuku]", { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, TE + 0.8);
      tl.addLabel("end", T_END);
      tl.to({}, { duration: 0.3 }, T_END);
      tlRef.current = tl;

      // 吊り革はずっと揺れている
      gsap.fromTo("[data-sway]", { rotation: -6, transformOrigin: "50% 0%" }, { rotation: 6, duration: 1.1, ease: "sine.inOut", repeat: -1, yoyo: true, stagger: { each: 0.12, from: "random" } });

      gsap.from("[data-hero] > *", { y: 30, opacity: 0, stagger: 0.1, duration: 1, ease: "expo.out", delay: 0.2 });
      gsap.from("[data-rise]", { y: 80, rotation: 4, opacity: 0, duration: 1.4, ease: "expo.out", delay: 0.1, clearProps: "all" });

      fadeUp("[data-stat]", q("[data-stats]")[0], { stagger: 0.12 });
      countUp(root.current!);
      fadeUp("[data-card]", q("[data-ranking]")[0], { stagger: 0.06, clearProps: "transform,opacity" });
      fadeUp("[data-plan]", q("[data-plans]")[0], { stagger: 0.12 });
      gsap.from("[data-end-char]", {
        scale: 3,
        opacity: 0,
        rotation: () => gsap.utils.random(-30, 30),
        stagger: 0.12,
        duration: 0.5,
        ease: "power4.in",
        scrollTrigger: { trigger: "[data-end]", start: "top 70%" },
      });
    },
    { scope: root },
  );

  // 絞り込みでカードが並び変わるときは、前の位置から飛んでいく
  useLayoutEffect(() => {
    if (!flipState.current) return;
    Flip.from(flipState.current, {
      duration: 0.6,
      ease: "power3.inOut",
      absolute: true,
      stagger: 0.03,
      onEnter: (els) => gsap.fromTo(els, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5 }),
      onLeave: (els) => gsap.to(els, { scale: 0.5, opacity: 0, duration: 0.4 }),
    });
    flipState.current = null;
  }, [genre]);

  const pickGenre = (g: (typeof GENRES)[number]) => {
    if (g === genre) return;
    flipState.current = Flip.getState("[data-card]");
    setGenre(g);
  };

  const goTo = (label: string) => {
    const st = tlRef.current?.scrollTrigger;
    if (st) lenisRef.current?.scrollTo(st.labelToScroll(label), { duration: 1.4 });
  };

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="komakoma" tone="light" />
        <div ref={root} className="bg-[#ebe5d8] font-jp text-[#111]">
          {/* ガイドビューで1ページを読む */}
          <section data-read className="relative">
            <div data-stage className="relative h-svh overflow-hidden bg-[#ebe5d8] bg-[radial-gradient(#111_0.8px,transparent_1px)] bg-size-[14px_14px]">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(235,229,216,0.4)_20%,#ebe5d8_75%)]" />
              <div data-hero className="absolute top-[16vh] left-[6vw] z-10 max-w-[440px] max-[899px]:top-[80px] max-[899px]:right-5 max-[899px]:left-5">
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#e8322b]">MANGA APP</p>
                <h1 className="mt-3 font-dela text-[clamp(44px,6.4vw,92px)] leading-[1.02]">
                  コマ<span className="text-[#e8322b]">コマ</span>
                </h1>
                <p className="mt-5 font-dela text-[clamp(20px,2.2vw,30px)] leading-snug">通勤の15分で、1話。</p>
                <p className="mt-4 text-[14px] leading-[1.95] opacity-75 max-[899px]:hidden">
                  1コマずつ画面いっぱいに映す「コマ送り」で、満員電車でも片手で読める。毎朝7時に、全作品が1話ずつ無料になります。
                </p>
                <p className="mt-8 inline-flex items-center gap-3 border-2 border-[#111] bg-white px-4 py-2 text-[12px] font-bold shadow-[4px_4px_0_#111] max-[899px]:mt-4">
                  スクロールで表紙をめくる <span className="animate-bounce">↓</span>
                </p>
              </div>

              <div data-rise className="absolute inset-0">
                <div data-page className="absolute top-0 left-0" style={{ width: PAGE.w, height: PAGE.h, perspective: "3200px" }}>
                  <div className="absolute inset-0 bg-white shadow-[0_40px_80px_rgba(0,0,0,0.25)]">
                    <MangaPage />
                  </div>
                  <div data-cover className="absolute inset-0 origin-right transform-3d">
                    <div className="absolute inset-0 shadow-[0_40px_80px_rgba(0,0,0,0.3)] backface-hidden">
                      <Cover />
                    </div>
                    <div className="absolute inset-0 rotate-y-180 backface-hidden">
                      <CoverBack />
                    </div>
                  </div>
                  <div data-tsuzuku className="invisible absolute -right-[60px] -bottom-[40px] flex size-[190px] items-center justify-center">
                    <svg viewBox="0 0 190 190" className="absolute inset-0 size-full">
                      <polygon points={spiky(95, 95, 92, 92, { n: 14, depth: 0.22, seed: 12 })} fill="#e8322b" stroke="#111" strokeWidth={5} />
                    </svg>
                    <span className="relative font-dela text-[40px] text-white">つづく</span>
                  </div>
                </div>
              </div>

              {/* 読んでいるコマの案内。小さなページの地図で、押すとそのコマへ */}
              <div className="absolute right-5 bottom-[76px] z-10 flex items-end gap-4 max-sm:bottom-[70px]">
                <AnimatePresence mode="wait">
                  {active >= 0 && (
                    <motion.p
                      key={active}
                      className="border-2 border-[#111] bg-white px-3 py-1.5 text-[12px] font-bold shadow-[3px_3px_0_#111]"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                    >
                      コマ {active + 1} / {PANELS.length} ・ {PANELS[active].label}
                    </motion.p>
                  )}
                </AnimatePresence>
                <svg viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} className="w-[64px] border-2 border-[#111] bg-white shadow-[3px_3px_0_#111]" aria-label="コマの地図">
                  {PANELS.map((p, i) => (
                    <polygon
                      key={i}
                      points={poly(p.pts)}
                      onClick={() => goTo(`p${i}`)}
                      className="cursor-pointer transition-colors"
                      fill={i === active ? "#e8322b" : "#fff"}
                      stroke="#111"
                      strokeWidth={24}
                    >
                      <title>{`コマ${i + 1}へ`}</title>
                    </polygon>
                  ))}
                </svg>
              </div>
              <p className="absolute bottom-[80px] left-5 z-10 text-[11px] font-bold tracking-[0.2em] opacity-60 max-sm:hidden">← 右上から左下へ読みます</p>
            </div>
          </section>

          {/* 数字 */}
          <section data-stats className="grid gap-px border-y-4 border-[#111] bg-[#111] md:grid-cols-3">
            {[
              { to: 12480, unit: "作品", label: "マンガ・ウェブトゥーン" },
              { to: 7, unit: "時", label: "毎朝この時間に更新", pre: "毎朝" },
              { to: 4, unit: "分", label: "1話を読むのにかかる平均" },
            ].map((s) => (
              <div key={s.label} data-stat className="bg-white px-[6vw] py-12">
                <p className="font-dela text-[clamp(48px,6vw,84px)] leading-none">
                  {s.pre && <span className="text-[0.4em]">{s.pre}</span>}
                  <span data-to={s.to}>{s.to}</span>
                  <span className="text-[0.4em]">{s.unit}</span>
                </p>
                <p className="mt-3 text-[13px] opacity-70">{s.label}</p>
              </div>
            ))}
          </section>

          {/* ランキング */}
          <section data-ranking className="bg-white px-[5vw] py-[14vh]">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#e8322b]">RANKING</p>
                <h2 className="mt-2 font-dela text-[clamp(34px,4.6vw,64px)] leading-tight">今週、読まれた作品</h2>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="ジャンル">
                {GENRES.map((g) => (
                  <button
                    key={g}
                    onClick={() => pickGenre(g)}
                    aria-pressed={genre === g}
                    className={`border-2 border-[#111] px-3.5 py-1.5 text-[13px] font-bold transition-[translate,box-shadow,background-color] ${
                      genre === g ? "translate-x-[-2px] translate-y-[-2px] bg-[#111] text-white shadow-[4px_4px_0_#e8322b]" : "bg-white hover:bg-[#f3efe6]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <ul className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
              {RANKED.map((w, i) => (
                <li key={w.id} data-card data-flip-id={w.id} className={genre === "すべて" || genre === (w.genre as Genre) ? "" : "hidden"}>
                  <a href="#" onClick={(e) => e.preventDefault()} className="group block">
                    <div className="relative aspect-[300/420] border-[3px] border-[#111] shadow-[6px_6px_0_#111] transition-[translate,rotate,box-shadow] duration-300 group-hover:-translate-y-1.5 group-hover:-rotate-2 group-hover:shadow-[10px_10px_0_#e8322b]">
                      <WorkCover work={w} />
                      <span className="absolute -top-5 -left-4 font-dela text-[54px] leading-none text-white [paint-order:stroke] [-webkit-text-stroke:10px_#111]">{i + 1}</span>
                    </div>
                    <p className="mt-4 text-[11px] font-bold tracking-[0.15em] text-[#e8322b]">
                      {w.genre} ・ 全{w.eps}話
                    </p>
                    <h3 className="mt-1 text-[17px] leading-snug font-black">{w.title}</h3>
                    <p className="mt-1.5 text-[12.5px] leading-[1.75] opacity-70">{w.body}</p>
                    <p className="mt-2 text-[11px] opacity-50">今週 {w.readers}万人が読んだ</p>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* 擬音スタジオ */}
          <section className="border-y-4 border-[#111] bg-[#f3efe6] px-[5vw] py-[14vh]">
            <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#e8322b]">SFX STUDIO</p>
            <h2 className="mt-2 font-dela text-[clamp(34px,4.6vw,64px)] leading-tight">擬音を、描いてみる。</h2>
            <p className="mt-4 max-w-[560px] text-[14px] leading-[1.95] opacity-75">
              マンガの音は、文字の太さと傾きと、うしろの線で鳴っている。好きな言葉を入れて、調子を選んでください。
            </p>
            <div className="mt-10 grid items-start gap-8 lg:grid-cols-[360px_1fr]">
              <div>
                <label className="block text-[13px] font-bold" htmlFor="kk-sfx">
                  文字（8文字まで）
                </label>
                <input
                  id="kk-sfx"
                  value={sfx}
                  maxLength={8}
                  onChange={(e) => setSfx(e.target.value)}
                  className="mt-2 w-full border-[3px] border-[#111] bg-white px-4 py-3 font-dela text-[28px] outline-none focus:shadow-[5px_5px_0_#e8322b]"
                />
                <p className="mt-6 text-[13px] font-bold">調子</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {SFX_STYLES.map((s) => (
                    <button
                      key={s.key}
                      onClick={() => setSfxStyle(s.key)}
                      aria-pressed={sfxStyle === s.key}
                      className={`border-[3px] border-[#111] p-3 text-left transition-colors ${sfxStyle === s.key ? "bg-[#111] text-white" : "bg-white hover:bg-[#ebe5d8]"}`}
                    >
                      <span className="block text-[16px] font-black">{s.name}</span>
                      <span className="mt-1 block text-[11px] opacity-70">{s.body}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-6 text-[13px] font-bold">よく使われる音</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SFX_PRESETS.map((p) => (
                    <button
                      key={p.text}
                      onClick={() => {
                        setSfx(p.text);
                        setSfxStyle(p.style);
                      }}
                      className="rounded-full border-2 border-[#111] bg-white px-3 py-1 text-[13px] font-bold hover:bg-[#e8322b] hover:text-white"
                    >
                      {p.text}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-hidden border-[5px] border-[#111] bg-white shadow-[10px_10px_0_#111]">
                <SfxPreview text={sfx} style={sfxStyle} />
              </div>
            </div>
          </section>

          {/* 料金 */}
          <Yonkoma />

          <section data-plans className="bg-white px-[5vw] py-[14vh]">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#e8322b]">PLAN</p>
                <h2 className="mt-2 font-dela text-[clamp(34px,4.6vw,64px)] leading-tight">待てば、無料。</h2>
              </div>
              <div className="flex border-[3px] border-[#111] text-[13px] font-bold" role="group" aria-label="支払い">
                {[
                  [false, "月払い"],
                  [true, "年払い（2か月分お得）"],
                ].map(([v, l]) => (
                  <button key={String(v)} onClick={() => setYearly(v as boolean)} aria-pressed={yearly === v} className={`px-4 py-2 ${yearly === v ? "bg-[#111] text-white" : ""}`}>
                    {l as string}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {PLANS.map((p, i) => {
                const price = yearly ? p.monthly * 10 : p.monthly;
                return (
                  <div key={p.key} data-plan className="relative flex min-h-[380px] flex-col items-center justify-center px-12 py-14 text-center">
                    <svg viewBox="0 0 400 380" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
                      {p.shout ? (
                        <polygon points={spiky(200, 190, 196, 186, { n: 20, depth: 0.14, seed: 40 })} fill="#e8322b" stroke="#111" strokeWidth={5} strokeLinejoin="round" />
                      ) : (
                        <>
                          <polygon points={i === 0 ? "90,320 40,378 150,340" : "310,320 360,378 250,340"} fill="#fff" stroke="#111" strokeWidth={4} strokeLinejoin="round" />
                          <ellipse cx={200} cy={186} rx={196} ry={176} fill="#fff" stroke="#111" strokeWidth={4} />
                        </>
                      )}
                    </svg>
                    <div className={`relative ${p.shout ? "text-white" : ""}`}>
                      <h3 className="font-dela text-[26px]">{p.name}</h3>
                      <p className="mt-3 font-dela text-[46px] leading-none">
                        {price === 0 ? "¥0" : `¥${price.toLocaleString()}`}
                        <small className="ml-1 font-jp text-[13px] font-bold">{price === 0 ? "" : yearly ? "/年" : "/月"}</small>
                      </p>
                      <ul className="mt-5 space-y-1.5 text-[13px] leading-[1.7] font-bold">
                        {p.body.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* よくある質問 */}
          <section className="border-t-4 border-[#111] bg-[#f3efe6] px-[5vw] py-[12vh]">
            <div className="mx-auto max-w-[820px]">
              <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#e8322b]">FAQ</p>
              <h2 className="mt-2 font-dela text-[clamp(30px,4vw,52px)]">よくある質問</h2>
              <div className="mt-8">
                <Accordion
                  items={FAQ.map((f) => ({ q: f.q, a: f.a }))}
                  itemClass="mb-3 border-[3px] border-[#111] bg-white shadow-[5px_5px_0_#111]"
                  buttonClass="px-5 py-4 text-[15px] font-black"
                  bodyClass="px-5 pb-5 text-[14px] leading-[1.9] opacity-80"
                  iconClass="font-dela text-[24px] text-[#e8322b]"
                />
              </div>
            </div>
          </section>

          {/* つづく */}
          <section data-end className="relative overflow-hidden bg-[#111] px-[5vw] pt-[16vh] pb-[20vh] text-center text-white">
            <p className="text-[13px] tracking-[0.2em] opacity-70">あしたの通勤から、読みはじめる。</p>
            <p className="mt-6 font-dela text-[clamp(72px,14vw,220px)] leading-none" aria-label="つづく。">
              {[..."つづく。"].map((c, i) => (
                <span key={i} data-end-char className="inline-block">
                  {c}
                </span>
              ))}
            </p>
            <div className="mt-12 flex flex-wrap justify-center gap-4">
              <Magnetic>
                <a href="#" onClick={(e) => e.preventDefault()} className="block border-[3px] border-white bg-[#e8322b] px-8 py-4 text-[15px] font-black shadow-[6px_6px_0_#fff]">
                  アプリを無料でダウンロード
                </a>
              </Magnetic>
            </div>
            <p className="mt-10 text-[11px] opacity-45">※ 架空のマンガアプリです。作品・作者はすべて架空です</p>
          </section>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
