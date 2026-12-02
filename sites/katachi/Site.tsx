"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { lenisRef } from "@/lib/scroll";
import { ACTORS, ANSWERS, C, COLOR_NAME, COMPOSITIONS, CURRICULUM, KANDINSKY, type Key, type Shape } from "./data";

gsap.registerPlugin(ScrollTrigger, Flip);

const pct = (v: number) => `${(v / 8) * 100}%`;
const shapeClass: Record<Shape, string> = {
  circle: "rounded-full",
  rect: "",
  tri: "[clip-path:polygon(50%_0,100%_100%,0_100%)]",
  semi: "rounded-t-full",
};
const poseVars = (i: number, j: number) => {
  const [x, y, w, h, r = 0, c] = COMPOSITIONS[i].poses[j];
  return { left: pct(x), top: pct(y), width: pct(w), height: pct(h), rotation: r, backgroundColor: c ?? ACTORS[j].color };
};

function Kandinsky() {
  const shapes: { key: Key; name: string }[] = [
    { key: "tri", name: "三角" },
    { key: "sq", name: "四角" },
    { key: "ci", name: "円" },
  ];
  const cycle = [C.yellow, C.red, C.blue];
  const [fill, setFill] = useState<Record<Key, string | null>>({ tri: null, sq: null, ci: null });
  const [shown, setShown] = useState(false);
  const done = Object.values(fill).every(Boolean);
  const match = shapes.filter((s) => fill[s.key] === KANDINSKY[s.key]).length;

  return (
    <div>
      <div className="grid grid-cols-3 gap-6">
        {shapes.map((s) => (
          <div key={s.key}>
            <button
              onClick={() => {
                setShown(false);
                setFill((f) => ({ ...f, [s.key]: cycle[(cycle.indexOf(f[s.key] ?? "") + 1) % 3] }));
              }}
              className="group block w-full"
              aria-label={`${s.name}の色を変える（いまは${fill[s.key] ? COLOR_NAME[fill[s.key]!] : "なし"}）`}
            >
              <svg viewBox="0 0 100 100" className="w-full transition-transform duration-300 group-hover:scale-[1.04]">
                {s.key === "tri" && <polygon points="50,6 96,92 4,92" fill={fill.tri ?? "transparent"} stroke={C.black} strokeWidth={2.5} />}
                {s.key === "sq" && <rect x={8} y={8} width={84} height={84} fill={fill.sq ?? "transparent"} stroke={C.black} strokeWidth={2.5} />}
                {s.key === "ci" && <circle cx={50} cy={50} r={43} fill={fill.ci ?? "transparent"} stroke={C.black} strokeWidth={2.5} />}
              </svg>
            </button>
            <p className="mt-3 text-[13px] font-bold">
              {s.name} — {fill[s.key] ? COLOR_NAME[fill[s.key]!] : "押して色を塗る"}
            </p>
          </div>
        ))}
      </div>
      <button
        onClick={() => setShown(true)}
        disabled={!done}
        className="mt-8 bg-[#111] px-6 py-3 text-[14px] font-bold text-white transition-opacity disabled:opacity-30"
      >
        カンディンスキーの答えと比べる
      </button>
      <AnimatePresence>
        {shown && (
          <motion.div className="mt-10 grid gap-8 border-t-2 border-[#111] pt-8 md:grid-cols-3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {shapes.map((s) => (
              <div key={s.key}>
                <p className="text-[13px] font-bold">
                  {s.name}：カンディンスキーは「{COLOR_NAME[KANDINSKY[s.key]]}」
                  {fill[s.key] === KANDINSKY[s.key] ? " — 同じ" : ""}
                </p>
                <div className="mt-3 space-y-1.5">
                  {Object.entries(ANSWERS[s.key]).map(([c, v]) => (
                    <div key={c} className="flex items-center gap-2 text-[12px]">
                      <span className="w-4 font-bold">{COLOR_NAME[c]}</span>
                      <div className="h-4 flex-1 bg-[#111]/8">
                        <motion.div className="h-full" style={{ background: c, outline: fill[s.key] === c ? "2px solid #111" : undefined, outlineOffset: 2 }} initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
                      </div>
                      <span className="w-9 text-right font-grotesk tabular-nums">{v}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-[15px] leading-[1.9] font-bold md:col-span-3">
              3つのうち {match} つが、カンディンスキーと同じでした。{match === 3 ? "1923年のバウハウスの学生と、同じ感覚です。" : match === 0 ? "正解はありません。あなたの答えも、ひとつのかたちです。" : "答えは人の数だけあります。"}
              <span className="mt-1 block text-[12px] font-medium opacity-60">分布は、在校生と来場者 2,418 人の回答（架空）</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type PosterShape = { id: string; shape: Shape; color: string; x: number; y: number; w: number; h: number; r: number };
function layout(seed: number): { shapes: PosterShape[]; vertical: boolean; titleY: number } {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const colors = [C.red, C.yellow, C.blue, C.black];
  const kinds: Shape[] = ["circle", "rect", "tri", "semi", "rect", "circle"];
  return {
    shapes: kinds.map((shape, i) => {
      const w = 1 + Math.floor(rnd() * 3);
      const h = shape === "circle" || shape === "tri" ? w : shape === "semi" ? w / 2 : 1 + Math.floor(rnd() * 3);
      return { id: `p${i}`, shape, color: colors[Math.floor(rnd() * colors.length)], x: Math.floor(rnd() * (6 - w + 1)), y: Math.floor(rnd() * (5 - h + 1)), w, h, r: shape === "tri" ? [0, 90, 180, 270][Math.floor(rnd() * 4)] : 0 };
    }),
    vertical: rnd() > 0.5,
    titleY: 5 + Math.floor(rnd() * 2),
  };
}

function Poster() {
  const box = useRef<HTMLDivElement>(null);
  const flip = useRef<Flip.FlipState | null>(null);
  const [title, setTitle] = useState("オープンキャンパス");
  const [seed, setSeed] = useState(7);
  const L = layout(seed);

  useLayoutEffect(() => {
    if (!flip.current) return;
    Flip.from(flip.current, { duration: 0.8, ease: "power3.inOut", stagger: 0.04, absolute: true, scale: true });
    flip.current = null;
  }, [seed]);

  const cell = (v: number, n: number) => `${(v / n) * 100}%`;
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_minmax(0,460px)]">
      <div>
        <label htmlFor="kt-title" className="text-[13px] font-bold">
          ポスターの題
        </label>
        <input id="kt-title" value={title} maxLength={14} onChange={(e) => setTitle(e.target.value)} className="mt-2 w-full border-b-2 border-[#111] bg-transparent py-2 text-[clamp(22px,2.4vw,32px)] font-black outline-none" />
        <p className="mt-6 text-[14px] leading-[1.9]">
          かたちは 6 × 8 のマス目にそろえて置かれます。何度組み直しても、グリッドからははみ出しません。
        </p>
        <button
          onClick={() => {
            flip.current = Flip.getState(box.current!.querySelectorAll("[data-ps]"));
            setSeed((v) => (v * 48271) % 2147483647);
          }}
          className="mt-6 inline-flex items-center gap-3 bg-[#e53a1e] px-6 py-3 text-[14px] font-bold text-white"
        >
          ↻ 組み直す
        </button>
      </div>
      <div ref={box} className="relative aspect-[1/1.414] w-full overflow-hidden bg-[#f1ede4] shadow-[0_30px_60px_rgba(0,0,0,0.15)]">
        {/* 6 × 8 のマス目 */}
        <div className="pointer-events-none absolute inset-[6%] grid grid-cols-6 grid-rows-8 opacity-40" aria-hidden>
          {Array.from({ length: 48 }, (_, i) => (
            <span key={i} className="border-[0.5px] border-[#111]/15" />
          ))}
        </div>
        <div className="absolute inset-[6%]">
          {L.shapes.map((p) => (
            <div
              key={p.id}
              data-ps
              data-flip-id={p.id}
              className={`absolute ${shapeClass[p.shape]}`}
              style={{ left: cell(p.x, 6), top: cell(p.y, 8), width: cell(p.w, 6), height: cell(p.h, 8), background: p.color, rotate: `${p.r}deg`, mixBlendMode: "multiply" }}
            />
          ))}
          <p
            data-ps
            data-flip-id="title"
            className={`absolute left-0 font-jp leading-[1.05] font-black text-[#111] ${L.vertical ? "top-0 right-0 left-auto h-full text-[clamp(26px,3.4vw,44px)] [writing-mode:vertical-rl]" : "w-full text-[clamp(26px,3.4vw,44px)]"}`}
            style={L.vertical ? undefined : { top: cell(L.titleY, 8) }}
          >
            {title || "　"}
          </p>
          <div className="absolute right-0 bottom-0 left-0 flex items-end justify-between border-t-2 border-[#111] pt-2 font-grotesk text-[11px] font-bold">
            <span>
              KATACHI
              <br />
              SCHOOL OF FORM
            </span>
            <span className="text-right">
              2026.10.18 SUN
              <br />
              10:00—16:00
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [grid, setGrid] = useState(false);
  const [step, setStep] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "g" || e.key === "G") setGrid((v) => !v);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  useGSAP(
    () => {
      const actors = gsap.utils.toArray<HTMLElement>("[data-actor]");
      gsap.set(actors, { rotation: (j) => COMPOSITIONS[0].poses[j][4] ?? 0 });
      const N = COMPOSITIONS.length;
      const tl = gsap.timeline({
        defaults: { ease: "power3.inOut" },
        scrollTrigger: {
          trigger: "[data-stage]",
          start: "top top",
          end: `+=${(N - 1) * 110}%`,
          pin: true,
          scrub: 0.7,
          snap: { snapTo: "labels", inertia: false, duration: { min: 0.3, max: 0.9 }, ease: "power2.inOut" },
          onUpdate: (st) => {
            const s = Math.round(st.progress * (N - 1));
            setStep((v) => (v === s ? v : s));
          },
        },
      });
      tl.addLabel("c0", 0);
      for (let i = 1; i < N; i++) {
        actors.forEach((a, j) => tl.to(a, { ...poseVars(i, j), duration: 1 }, i - 1 + j * 0.02));
        tl.to(`[data-cap="${i - 1}"]`, { autoAlpha: 0, y: -30, duration: 0.35 }, i - 1 + 0.1);
        tl.fromTo(`[data-cap="${i}"]`, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.4 }, i - 1 + 0.55);
        tl.addLabel(`c${i}`, i + 0.2);
      }
      tl.to({}, { duration: 0.2 });
      tlRef.current = tl;

      gsap.from(actors, { scale: 0, rotation: () => gsap.utils.random(-120, 120), duration: 1.1, ease: "back.out(1.6)", stagger: 0.05, delay: 0.2 });
      gsap.from("[data-cap='0'] > *", { y: 30, opacity: 0, stagger: 0.08, duration: 0.9, ease: "expo.out", delay: 0.4 });
      gsap.utils.toArray<HTMLElement>("[data-rise]").forEach((el) =>
        gsap.from(el, { y: 50, opacity: 0, duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 82%" } }),
      );
      gsap.from("[data-bar]", { scaleX: 0, transformOrigin: "left center", duration: 0.9, ease: "power3.out", stagger: 0.07, scrollTrigger: { trigger: "[data-curric]", start: "top 70%" } });
    },
    { scope: root },
  );

  const goStep = (i: number) => {
    const st = tlRef.current?.scrollTrigger;
    if (st) lenisRef.current?.scrollTo(st.labelToScroll(`c${i}`), { duration: 1.4 });
  };

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="katachi" tone="light" />
        <div ref={root} className="bg-[#f1ede4] font-jp text-[#111]">
          {/* グリッドの表示 */}
          <button
            onClick={() => setGrid((v) => !v)}
            className="fixed top-[18px] right-5 z-[95] border-2 border-[#111] bg-[#f1ede4] px-3 py-2 font-grotesk text-[11px] font-bold tracking-[0.12em]"
            aria-pressed={grid}
          >
            GRID {grid ? "ON" : "OFF"} <span className="opacity-50 max-sm:hidden">[G]</span>
          </button>
          <div className={`pointer-events-none fixed inset-0 z-[80] grid grid-cols-12 gap-[2vw] px-[5vw] transition-opacity duration-300 max-md:grid-cols-4 ${grid ? "opacity-100" : "opacity-0"}`} aria-hidden>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className={`bg-[#e53a1e]/10 outline outline-[#e53a1e]/40 ${i >= 4 ? "max-md:hidden" : ""}`} />
            ))}
          </div>

          {/* 形が組み変わる舞台 */}
          <section data-stage className="relative h-svh overflow-hidden">
            <div className="absolute inset-0 grid grid-cols-12 gap-[2vw] px-[5vw] pt-[100px] pb-[90px] max-md:grid-cols-4 max-md:pt-[80px]">
              <div className="relative col-span-4 max-md:order-2 max-md:col-span-4 max-md:h-[34svh]">
                <p className="font-grotesk text-[11px] font-bold tracking-[0.3em]">KATACHI SCHOOL OF FORM</p>
                {COMPOSITIONS.map((c, i) => (
                  <div key={c.key} data-cap={i} className={`absolute inset-x-0 top-[70px] max-md:top-[26px] ${i === 0 ? "" : "invisible"}`}>
                    <p className="font-grotesk text-[clamp(56px,7vw,110px)] leading-none font-bold tracking-[-0.04em] max-md:text-[44px]">{c.no}</p>
                    <h2 className="mt-4 text-[clamp(26px,2.7vw,40px)] leading-[1.25] font-black max-md:text-[22px]">{c.title}</h2>
                    <p className="mt-4 max-w-[380px] text-[14px] leading-[1.95] max-md:text-[13px]">{c.body}</p>
                  </div>
                ))}
                <div className="absolute bottom-0 left-0 flex gap-2 max-md:hidden">
                  {COMPOSITIONS.map((c, i) => (
                    <button key={c.key} onClick={() => goStep(i)} aria-label={`${c.no} へ`} className={`h-2 transition-[width,background-color] duration-300 ${step === i ? "w-10 bg-[#111]" : "w-4 bg-[#111]/25 hover:bg-[#111]/50"}`} />
                  ))}
                </div>
              </div>
              <div className="relative col-span-8 col-start-5 flex items-center justify-center max-md:order-1 max-md:col-span-4 max-md:col-start-1">
                <div className="relative aspect-square h-full max-h-full max-w-full">
                  {ACTORS.map((a, j) => {
                    const [x, y, w, h] = COMPOSITIONS[0].poses[j];
                    const style: CSSProperties = { left: pct(x), top: pct(y), width: pct(w), height: pct(h), background: a.color };
                    return <div key={j} data-actor className={`absolute ${shapeClass[a.shape]}`} style={style} />;
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* カンディンスキーの問い */}
          <section className="grid grid-cols-12 gap-[2vw] border-t-2 border-[#111] px-[5vw] py-[16vh] max-md:grid-cols-4">
            <div data-rise className="col-span-4 max-md:col-span-4">
              <p className="font-grotesk text-[11px] font-bold tracking-[0.3em]">QUESTIONNAIRE 1923</p>
              <h2 className="mt-4 text-[clamp(30px,3.4vw,52px)] leading-[1.2] font-black">
                三角は、
                <br />
                何色ですか。
              </h2>
              <p className="mt-6 max-w-[360px] text-[14px] leading-[1.95]">
                1923年、画家のカンディンスキーは学生たちに、3つのかたちに黄・赤・青を1色ずつ塗る問いを配りました。押すたびに色が変わります。
              </p>
            </div>
            <div data-rise className="col-span-7 col-start-6 max-md:col-span-4 max-md:col-start-1">
              <Kandinsky />
            </div>
          </section>

          {/* カリキュラム */}
          <section data-curric className="border-t-2 border-[#111] px-[5vw] py-[16vh]">
            <div className="grid grid-cols-12 gap-[2vw] max-md:grid-cols-4">
              <div data-rise className="col-span-4 max-md:col-span-4">
                <p className="font-grotesk text-[11px] font-bold tracking-[0.3em]">CURRICULUM</p>
                <h2 className="mt-4 text-[clamp(30px,3.4vw,52px)] leading-[1.2] font-black">4年、8学期。</h2>
              </div>
              <p data-rise className="col-span-5 col-start-6 self-end text-[14px] leading-[1.95] max-md:col-span-4 max-md:col-start-1">
                最初の1年は全員が予備課程。2年目からは工房を選び、重ねて学びます。
              </p>
            </div>
            <div className="mt-12 overflow-x-auto" data-lenis-prevent>
              <div className="min-w-[760px]">
                <div className="grid grid-cols-[140px_repeat(8,1fr)] border-b-2 border-[#111] pb-2 font-grotesk text-[11px] font-bold">
                  <span />
                  {Array.from({ length: 8 }, (_, i) => (
                    <span key={i} className="border-l border-[#111]/20 pl-2">
                      {Math.floor(i / 2) + 1}年 {i % 2 ? "後期" : "前期"}
                    </span>
                  ))}
                </div>
                {CURRICULUM.map((c, i) => (
                  <div key={c.en} className="relative grid grid-cols-[140px_repeat(8,1fr)] items-center border-b border-[#111]/15 py-3" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                    <p className="text-[14px] font-black">
                      {c.name}
                      <span className="ml-2 font-grotesk text-[10px] font-bold opacity-50">{c.en}</span>
                    </p>
                    <div data-bar className="h-9 transition-[filter] duration-200" style={{ gridColumn: `${c.from + 2} / ${c.to + 2}`, background: c.color, filter: hover !== null && hover !== i ? "grayscale(1) opacity(0.25)" : undefined }}>
                      <p className={`px-3 py-2 text-[12px] leading-tight font-bold whitespace-nowrap ${c.color === C.yellow ? "text-[#111]" : "text-white"}`}>{c.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ポスター */}
          <section className="border-t-2 border-[#111] px-[5vw] py-[16vh]">
            <div data-rise>
              <p className="font-grotesk text-[11px] font-bold tracking-[0.3em]">OPEN CAMPUS — 2026.10.18</p>
              <h2 className="mt-4 text-[clamp(30px,3.4vw,52px)] leading-[1.2] font-black">ポスターを、組んでみる。</h2>
            </div>
            <div className="mt-12">
              <Poster />
            </div>
          </section>

          <footer className="grid grid-cols-12 gap-[2vw] bg-[#111] px-[5vw] pt-[12vh] pb-[110px] text-[#f1ede4] max-md:grid-cols-4">
            <p className="col-span-6 font-grotesk text-[clamp(44px,7vw,110px)] leading-[0.9] font-bold tracking-[-0.04em] max-md:col-span-4">
              KATA
              <br />
              CHI.
            </p>
            <div className="col-span-4 col-start-9 self-end text-[13px] leading-[1.9] max-md:col-span-4 max-md:col-start-1">
              <p>かたち造形学校 ・ 4年制 ・ 定員 各学年 48名</p>
              <div className="mt-4">
                <Magnetic>
                  <a href="#" onClick={(e) => e.preventDefault()} className="inline-block bg-[#f7c11e] px-6 py-3 font-bold text-[#111]">
                    オープンキャンパスを予約する
                  </a>
                </Magnetic>
              </div>
              <p className="mt-6 text-[11px] opacity-50">※ 架空の学校です。回答の分布も架空です</p>
            </div>
          </footer>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
