"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { fadeUp } from "@/lib/anim";
import { COMBOS, PAPER, PAPERS, SIZES, ZINES, suriState, type Combo } from "./inks";

gsap.registerPlugin(ScrollTrigger, Draggable);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.3 0 0 0 0 0.22 0 0 0 0.16 0'/></filter><rect width='220' height='220' filter='url(%23n)'/></svg>\")";
const paper: CSSProperties = { backgroundColor: PAPER, backgroundImage: GRAIN };
const dots = (color: string, size = 8, r = 34): CSSProperties => ({
  backgroundImage: `radial-gradient(circle, ${color} ${r}%, transparent ${r + 2}%)`,
  backgroundSize: `${size}px ${size}px`,
});
const LPIS = [
  { v: 12, name: "粗い" },
  { v: 7, name: "ふつう" },
  { v: 4.5, name: "細かい" },
];
const FEST = new Date(2026, 10, 23);

/** 2版で刷った見出し。インク1の版が、版ずれのぶんだけずれて重なる */
function Riso({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <span aria-hidden className="absolute inset-0 text-(--ink1) mix-blend-multiply" style={{ transform: "translate(var(--misx), var(--misy))" }}>
        {children}
      </span>
      <span className="relative text-(--ink2) mix-blend-multiply">{children}</span>
    </span>
  );
}

function Registration() {
  const box = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const drag = useRef<Draggable | null>(null);
  const [off, setOff] = useState<[number, number]>([34, -22]);
  const [ok, setOk] = useState(false);

  useGSAP(
    () => {
      gsap.set(plate.current, { x: 34, y: -22 });
      drag.current = Draggable.create(plate.current, {
        type: "x,y",
        onDrag(this: Draggable) {
          setOff([Math.round(this.x), Math.round(this.y)]);
        },
        onRelease(this: Draggable) {
          // 3px 以内なら、ぴたりと合わせる
          if (Math.abs(this.x) <= 3 && Math.abs(this.y) <= 3) {
            gsap.to(plate.current, { x: 0, y: 0, duration: 0.25, ease: "power2.out", onComplete: () => this.update() });
            setOff([0, 0]);
            setOk(true);
          }
        },
      })[0];
    },
    { scope: box },
  );

  const nudge = (dx: number, dy: number) => {
    const d = drag.current;
    if (!d) return;
    const x = Math.round(d.x + dx);
    const y = Math.round(d.y + dy);
    gsap.set(plate.current, { x, y });
    d.update();
    setOff([x, y]);
    if (x === 0 && y === 0) setOk(true);
  };
  const shuffle = () => {
    const x = Math.round((Math.random() > 0.5 ? 1 : -1) * (20 + Math.random() * 30));
    const y = Math.round((Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 24));
    gsap.to(plate.current, { x, y, duration: 0.5, ease: "power3.out", onComplete: () => drag.current?.update() });
    setOff([x, y]);
    setOk(false);
  };

  const Tombo = ({ c }: { c: string }) => (
    <g stroke={c} strokeWidth={1.4} fill="none">
      {[
        [18, 18],
        [462, 18],
        [18, 302],
        [462, 302],
      ].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <circle cx={x} cy={y} r={7} />
          <path d={`M${x - 13} ${y}H${x + 13}M${x} ${y - 13}V${y + 13}`} />
        </g>
      ))}
    </g>
  );

  return (
    <div ref={box}>
      <div
        className="relative mx-auto aspect-[480/320] w-full max-w-[640px] overflow-hidden bg-white shadow-[0_20px_50px_rgba(0,0,0,0.12)] outline-none"
        tabIndex={0}
        role="group"
        aria-label="2枚目の版をドラッグか矢印キーで動かし、1枚目に重ねてください"
        onKeyDown={(e) => {
          const m: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
          if (m[e.key]) {
            e.preventDefault();
            nudge(...m[e.key]);
          }
        }}
      >
        {/* 1版目（インク1）：山と太陽 */}
        <svg viewBox="0 0 480 320" className="absolute inset-0 size-full mix-blend-multiply">
          <defs>
            <pattern id="sr-d" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
              <circle cx={3.5} cy={3.5} r={2.2} fill="var(--ink1)" />
            </pattern>
          </defs>
          <circle cx={330} cy={112} r={62} fill="url(#sr-d)" />
          <path d="M40 250 L150 118 L220 196 L286 140 L440 250 Z" fill="var(--ink1)" />
          <rect x={40} y={262} width={400} height={18} fill="url(#sr-d)" />
          <Tombo c="var(--ink1)" />
        </svg>
        {/* 2版目（インク2）：線と文字。これを動かす */}
        <div ref={plate} className="absolute inset-0 cursor-grab mix-blend-multiply active:cursor-grabbing">
          <svg viewBox="0 0 480 320" className="size-full">
            <path d="M40 250 L150 118 L220 196 L286 140 L440 250" fill="none" stroke="var(--ink2)" strokeWidth={4} strokeLinejoin="round" />
            <path d="M120 250 V214 L142 196 L164 214 V250 Z" fill="var(--ink2)" />
            <rect x={136} y={226} width={12} height={24} fill="#fff" />
            {[280, 292, 304].map((y, i) => (
              <line key={y} x1={60 + i * 30} x2={420 - i * 30} y1={y} y2={y} stroke="var(--ink2)" strokeWidth={3} />
            ))}
            <text x={40} y={70} fontSize={36} fontWeight={900} fill="var(--ink2)" style={{ fontFamily: "var(--f-jp)" }}>
              ZINEの市
            </text>
            <Tombo c="var(--ink2)" />
          </svg>
        </div>
        <AnimatePresence>
          {ok && (
            <motion.div
              className="pointer-events-none absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-6 border-4 border-(--ink2) bg-white/80 px-5 py-2 font-dela text-[clamp(22px,3vw,34px)] text-(--ink2)"
              initial={{ scale: 2.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 18 }}
            >
              見当、ぴったり。
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mx-auto mt-5 flex max-w-[640px] flex-wrap items-center justify-between gap-4 text-[14px]">
        <p className="font-mono tabular-nums">
          ずれ x {off[0] >= 0 ? "+" : ""}
          {off[0]}px ・ y {off[1] >= 0 ? "+" : ""}
          {off[1]}px
        </p>
        <button onClick={shuffle} className="rounded-full border-2 border-(--ink2) px-4 py-1.5 font-bold hover:bg-(--ink2) hover:text-white">
          もう一度ずらす
        </button>
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [combo, setCombo] = useState<Combo>(COMBOS[0]);
  const [lpi, setLpi] = useState(7);
  const [copies, setCopies] = useState(200);
  const [colors, setColors] = useState(2);
  const [paperKey, setPaperKey] = useState<(typeof PAPERS)[number]["key"]>("joshitsu");
  const [size, setSize] = useState<(typeof SIZES)[number]["key"]>("A4");
  const [days, setDays] = useState<number | null>(null);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    suriState.ink1 = combo.ink1;
    suriState.ink2 = combo.ink2;
  }, [combo]);
  useEffect(() => {
    suriState.lpi = lpi;
  }, [lpi]);

  useEffect(() => {
    const d0 = new Date();
    d0.setHours(0, 0, 0, 0);
    setDays(Math.round((FEST.getTime() - d0.getTime()) / 86400000));
    const m = () => setCompact(window.innerWidth < 900);
    m();
    window.addEventListener("resize", m);
    // HTML の見出しの版ずれは、3D と同じ値を小さめに使う
    let raf = 0;
    const tick = () => {
      const r = root.current;
      if (r) {
        r.style.setProperty("--misx", `${(suriState.mis * 0.35).toFixed(2)}px`);
        r.style.setProperty("--misy", `${(suriState.mis * 0.18).toFixed(2)}px`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", m);
    };
  }, []);

  useGSAP(
    () => {
      gsap.from("[data-hero] > *", { y: 30, opacity: 0, stagger: 0.1, duration: 1, ease: "expo.out", delay: 0.2 });
      fadeUp("[data-step]", root.current!.querySelector("[data-steps]")!, { stagger: 0.12 });
      fadeUp("[data-zine]", root.current!.querySelector("[data-zines]")!, { stagger: 0.06 });
    },
    { scope: root },
  );

  const pk = PAPERS.find((p) => p.key === paperKey)!;
  const k = SIZES.find((s) => s.key === size)!.k;
  const master = colors * 1500;
  const run = Math.round(copies * colors * 4 * k);
  const sheets = Math.round(copies * pk.yen * k);
  const total = master + run + sheets;
  const copyShop = Math.round(copies * 30 * k * (colors > 1 ? 1 : 0.4) + copies * pk.yen * k);
  const lead = copies <= 300 ? "翌日" : copies <= 1000 ? "2営業日" : "3営業日";

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="suri" tone="light" />
        <Scene compact={compact} />
        <div ref={root} className="relative z-10 font-jp text-(--ink2)" style={{ "--ink1": combo.ink1, "--ink2": combo.ink2 } as CSSProperties}>
          {/* インクの切り替え */}
          <div className="fixed top-[18px] right-5 z-50 flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-3 py-2 backdrop-blur-md" role="group" aria-label="インクの組み合わせ">
            {COMBOS.map((c) => (
              <button key={c.key} onClick={() => setCombo(c)} title={c.name} aria-label={c.name} aria-pressed={combo.key === c.key} className={`relative size-7 rounded-full transition-transform hover:scale-110 ${combo.key === c.key ? "ring-2 ring-black ring-offset-2" : ""}`}>
                <span className="absolute top-0 left-0 size-5 rounded-full mix-blend-multiply" style={{ background: c.ink1 }} />
                <span className="absolute right-0 bottom-0 size-5 rounded-full mix-blend-multiply" style={{ background: c.ink2 }} />
              </button>
            ))}
          </div>

          {/* ヒーロー（3D の刷り機が後ろで回っている） */}
          <section className="relative flex h-svh items-center px-[6vw] max-[899px]:items-start max-[899px]:pt-[90px]">
            <div data-hero className="max-w-[560px]">
              <p className="font-grotesk text-[11px] font-bold tracking-[0.4em]">RISOGRAPH PRINT &amp; ZINE</p>
              <h1 className="mt-2 font-dela text-[clamp(110px,17vw,250px)] leading-[0.95]">
                <Riso>刷</Riso>
                <Riso className="ml-4 align-top font-archivo text-[0.28em] leading-none">SURI</Riso>
              </h1>
              <p className="mt-6 max-w-[420px] rounded-[2px] bg-[#f3efe4]/80 p-2 text-[15px] leading-[2] font-bold">
                1色ずつ版をつくって、重ねて刷る孔版印刷の店。ずれも、かすれも、味になる。
              </p>
              <div className="mt-8 inline-flex items-center gap-1 rounded-full bg-white/80 p-1 text-[13px] font-bold backdrop-blur" role="group" aria-label="網点の細かさ">
                <span className="px-3 opacity-70">網点</span>
                {LPIS.map((l) => (
                  <button key={l.v} onClick={() => setLpi(l.v)} aria-pressed={lpi === l.v} className={`rounded-full px-3 py-1.5 transition-colors ${lpi === l.v ? "bg-(--ink2) text-white" : "hover:bg-black/5"}`}>
                    {l.name}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[12px] font-bold opacity-70">↓ 速くスクロールすると、版がずれる</p>
            </div>
          </section>

          {/* しくみ */}
          <section data-steps className="relative px-[6vw] py-[16vh]" style={paper}>
            <p className="font-grotesk text-[11px] font-bold tracking-[0.4em]">HOW IT WORKS</p>
            <h2 className="mt-3 font-dela text-[clamp(36px,5vw,72px)] leading-[1.15]">
              <Riso>色の数だけ、版がある。</Riso>
            </h2>
            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {[
                { n: "01", t: "原稿を、色ごとに分ける", b: "ピンクの版、青の版。1色ずつ白黒の原稿にします。濃いところほど、インクがたくさん乗ります。", art: "split" },
                { n: "02", t: "版（マスター）をつくる", b: "原稿を熱で和紙に焼きつけ、小さな穴をあけます。インクはこの穴を通って紙に落ちます。", art: "master" },
                { n: "03", t: "1色ずつ、重ねて刷る", b: "1色目を刷ったら、ドラムを替えて2色目。重なったところは、色が混ざって3色目になります。", art: "over" },
              ].map((s) => (
                <article key={s.n} data-step className="border-t-4 border-(--ink2) pt-5">
                  <div className="relative mb-6 aspect-[4/3] overflow-hidden bg-white">
                    {s.art === "split" && (
                      <>
                        <div className="absolute top-[18%] left-[12%] size-[46%] rounded-full mix-blend-multiply" style={dots("var(--ink1)", 7, 38)} />
                        <div className="absolute right-[12%] bottom-[16%] size-[40%] mix-blend-multiply" style={{ background: "var(--ink2)", clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }} />
                      </>
                    )}
                    {s.art === "master" && (
                      <div className="absolute inset-[14%] border-2 border-(--ink2)" style={dots("var(--ink2)", 6, 18)}>
                        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-dela text-[40px] text-white [paint-order:stroke] [-webkit-text-stroke:6px_var(--ink2)]">版</span>
                      </div>
                    )}
                    {s.art === "over" && (
                      <>
                        <div className="absolute top-[16%] left-[16%] size-[50%] rounded-full bg-(--ink1) mix-blend-multiply" />
                        <div className="absolute right-[16%] bottom-[14%] size-[50%] rounded-full bg-(--ink2) mix-blend-multiply" />
                      </>
                    )}
                  </div>
                  <p className="font-mono text-[12px] font-bold">{s.n}</p>
                  <h3 className="mt-1 text-[20px] font-black">{s.t}</h3>
                  <p className="mt-2 text-[14px] leading-[1.95] font-medium opacity-85">{s.b}</p>
                </article>
              ))}
            </div>
          </section>

          {/* 見当合わせ */}
          <section className="px-[6vw] py-[16vh]" style={{ ...paper, ...dots("rgba(0,0,0,0.05)", 10, 20), backgroundColor: PAPER }}>
            <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em]">REGISTRATION</p>
                <h2 className="mt-3 font-dela text-[clamp(36px,5vw,72px)] leading-[1.15]">
                  <Riso>見当を、合わせる。</Riso>
                </h2>
                <p className="mt-6 max-w-[420px] text-[15px] leading-[2] font-medium">
                  2色目の版は、どうしても少しずれます。四隅の十字の印（トンボ）を目印に、2枚目の版をドラッグして重ねてください。矢印キーなら1pxずつ動きます。
                </p>
              </div>
              <Registration />
            </div>
          </section>

          {/* 見積もり */}
          <section className="px-[6vw] py-[16vh]" style={paper}>
            <p className="font-grotesk text-[11px] font-bold tracking-[0.4em]">ESTIMATE</p>
            <h2 className="mt-3 font-dela text-[clamp(36px,5vw,72px)] leading-[1.15]">
              <Riso>たくさん刷るほど、安くなる。</Riso>
            </h2>
            <div className="mt-12 grid gap-10 lg:grid-cols-2">
              <div className="space-y-8">
                <div>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="sr-copies" className="text-[14px] font-black">
                      部数
                    </label>
                    <p className="font-dela text-[32px]">
                      {copies.toLocaleString()}
                      <span className="font-jp text-[14px]">部</span>
                    </p>
                  </div>
                  <input id="sr-copies" type="range" min={10} max={2000} step={10} value={copies} onChange={(e) => setCopies(Number(e.target.value))} className="mt-2 w-full accent-(--ink2)" />
                </div>
                {[
                  { label: "色数", opts: [1, 2, 3].map((n) => ({ k: String(n), l: `${n}色` })), v: String(colors), set: (v: string) => setColors(Number(v)) },
                  { label: "用紙", opts: PAPERS.map((p) => ({ k: p.key, l: p.name })), v: paperKey, set: (v: string) => setPaperKey(v as typeof paperKey) },
                  { label: "サイズ", opts: SIZES.map((s) => ({ k: s.key, l: s.key })), v: size, set: (v: string) => setSize(v as typeof size) },
                ].map((g) => (
                  <div key={g.label}>
                    <p className="text-[14px] font-black">{g.label}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {g.opts.map((o) => (
                        <button key={o.k} onClick={() => g.set(o.k)} aria-pressed={g.v === o.k} className={`rounded-full border-2 border-(--ink2) px-4 py-1.5 text-[14px] font-bold transition-colors ${g.v === o.k ? "bg-(--ink2) text-white" : "hover:bg-(--ink1)/20"}`}>
                          {o.l}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-white p-7 shadow-[0_20px_50px_rgba(0,0,0,0.08)]">
                <dl className="space-y-3 text-[14px] font-bold">
                  {[
                    ["製版代", `${colors}色 × ¥1,500`, master],
                    ["刷り代", `${copies}部 × ${colors}色`, run],
                    ["用紙代", `${pk.name} ${size}`, sheets],
                  ].map(([a, b, v]) => (
                    <div key={a as string} className="flex items-baseline justify-between border-b border-dashed border-(--ink2)/40 pb-2">
                      <dt>
                        {a} <span className="ml-2 text-[12px] opacity-60">{b}</span>
                      </dt>
                      <dd className="font-mono">¥{(v as number).toLocaleString()}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-6 flex items-end justify-between">
                  <p className="text-[14px] font-black">合計（税込）</p>
                  <p className="font-dela text-[clamp(36px,4vw,52px)] leading-none">¥{total.toLocaleString()}</p>
                </div>
                <p className="mt-2 text-right text-[13px] font-bold">1部あたり ¥{(total / copies).toFixed(1)} ・ 仕上がり {lead}</p>
                {/* カラーコピーとの比べ */}
                <div className="mt-8 space-y-3 text-[12px] font-bold">
                  {[
                    ["リソグラフ", total, "var(--ink2)"],
                    ["カラーコピー", copyShop, "var(--ink1)"],
                  ].map(([l, v, c]) => (
                    <div key={l as string}>
                      <div className="flex justify-between">
                        <span>{l}</span>
                        <span className="font-mono">¥{(v as number).toLocaleString()}</span>
                      </div>
                      <div className="mt-1 h-3 bg-black/5">
                        <motion.div className="h-full mix-blend-multiply" style={{ background: c as string }} animate={{ width: `${((v as number) / Math.max(total, copyShop)) * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 22 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ZINE の市 */}
          <section data-zines className="px-[6vw] py-[16vh]" style={paper}>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em]">ZINE FAIR</p>
                <h2 className="mt-3 font-dela text-[clamp(36px,5vw,72px)] leading-[1.15]">
                  <Riso>ZINEの市、2026。</Riso>
                </h2>
                <p className="mt-4 text-[15px] font-bold">11月23日（月・祝）11:00–18:00 ・ 刷 SURI 2階 ・ 入場無料</p>
              </div>
              <p className="font-dela text-[clamp(56px,8vw,120px)] leading-none">
                <Riso>{days ?? "--"}</Riso>
                <span className="ml-2 font-jp text-[16px] font-black">日後</span>
              </p>
            </div>
            <ul className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">
              {ZINES.map((z, i) => (
                <li key={z.title} data-zine>
                  <a href="#" onClick={(e) => e.preventDefault()} className="group block">
                    <div className="relative aspect-[1/1.414] overflow-hidden bg-white shadow-[0_14px_30px_rgba(0,0,0,0.1)] transition-transform duration-300 group-hover:-rotate-2">
                      <div
                        className="absolute mix-blend-multiply transition-transform duration-500 group-hover:translate-x-2 group-hover:-translate-y-1"
                        style={{
                          ...(i % 2 ? dots("var(--ink1)", 7, 38) : { background: "var(--ink1)" }),
                          inset: ["12% 14% 34% 14%", "20% 10% 20% 30%", "8% 30% 40% 8%", "30% 12% 12% 12%"][i % 4],
                          borderRadius: i % 3 === 0 ? "50%" : 0,
                          clipPath: i % 3 === 2 ? "polygon(50% 0, 100% 100%, 0 100%)" : undefined,
                        }}
                      />
                      <p className="absolute right-[8%] bottom-[8%] left-[8%] text-[clamp(14px,1.6vw,19px)] leading-snug font-black text-(--ink2) mix-blend-multiply">{z.title}</p>
                      <p className="absolute top-[6%] left-[8%] font-mono text-[10px] font-bold text-(--ink2)">No.{String(i + 1).padStart(2, "0")}</p>
                    </div>
                    <p className="mt-3 text-[13px] font-bold">{z.who}</p>
                    <p className="text-[12px] font-medium opacity-70">{z.pages}ページ ・ リソ2色</p>
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-16 flex justify-center">
              <Magnetic>
                <a href="#" onClick={(e) => e.preventDefault()} className="block rounded-full bg-(--ink2) px-9 py-4 text-[15px] font-black text-white">
                  出店を申し込む（10月31日まで）
                </a>
              </Magnetic>
            </div>
          </section>

          <footer className="px-[6vw] pt-10 pb-[100px] text-[12px] font-bold" style={paper}>
            <p>刷 SURI ・ リソグラフ印刷と ZINE の店 ・ 11:00–19:00（火曜休み）</p>
            <p className="mt-2 opacity-60">※ 架空の印刷所です。ZINE・出店者もすべて架空です</p>
          </footer>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
