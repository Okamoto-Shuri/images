"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { fadeUp } from "@/lib/anim";
import { lenisRef } from "@/lib/scroll";
import { HONSHU, KYUSHU, LIGHTS, ROOMS, ROUTE, SHIKOKU, STATIONS, clock, seats, smooth, type Theme } from "./route";
import { gekkoState } from "./state";
import Sleep from "./Sleep";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, DrawSVGPlugin);

const Window = dynamic(() => import("./Window"), { ssr: false });

const ROUTE_D = smooth(ROUTE);
const poly = (pts: [number, number][]) => pts.map((p) => p.join(",")).join(" ");
const hexMix = (a: string, b: string, t: number) => {
  const h = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return `rgb(${h(a)
    .map((v, i) => Math.round(v + (h(b)[i] - v) * t))
    .join(",")})`;
};

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLParagraphElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [marks, setMarks] = useState<number[]>(STATIONS.map((_, i) => i / (STATIONS.length - 1)));
  const [at, setAt] = useState(0);
  const [next, setNext] = useState(1);
  const [room, setRoom] = useState<(typeof ROOMS)[number]["key"]>("twin");
  const [days, setDays] = useState<Date[] | null>(null);
  const [day, setDay] = useState(0);

  useEffect(() => {
    const d0 = new Date();
    setDays(Array.from({ length: 14 }, (_, i) => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i + 1)));
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element>(s: string) => root.current!.querySelector<T>(s)!;
      const path = q<SVGPathElement>("#gk-route");
      const cam = q<SVGGElement>("[data-cam]");
      const stage = q<HTMLElement>("[data-stage]");
      const L = path.getTotalLength();

      // 駅がルートのどこ（0〜1）にあるかを、パス上の点を調べて求める
      const prog = STATIONS.map((s, i) => {
        if (i === 0) return 0;
        if (i === STATIONS.length - 1) return 1;
        let best = 0;
        let bd = Infinity;
        for (let k = 0; k <= 600; k++) {
          const p = path.getPointAtLength((L * k) / 600);
          const d = (p.x - s.at[0]) ** 2 + (p.y - s.at[1]) ** 2;
          if (d < bd) ((bd = d), (best = k / 600));
        }
        return best;
      });
      setMarks(prog);

      let lastAt = -2;
      let lastNext = -2;
      const update = (p: number) => {
        // 地図のカメラ：出発直後に寄り、終点で引いて全体を見せる
        const pt = path.getPointAtLength(L * p);
        const zoomIn = gsap.utils.clamp(0, 1, p / 0.04);
        const zoomOut = gsap.utils.clamp(0, 1, (p - 0.95) / 0.05);
        const s = 1 + 1.4 * zoomIn - 1.1 * zoomOut;
        const cx = gsap.utils.interpolate(500, pt.x, zoomIn * (1 - zoomOut * 0.7));
        const cy = gsap.utils.interpolate(300, pt.y, zoomIn * (1 - zoomOut * 0.7));
        cam.setAttribute("transform", `translate(500 300) scale(${s.toFixed(4)}) translate(${(-cx).toFixed(2)} ${(-cy).toFixed(2)})`);

        // いまどの駅と駅のあいだにいるか
        let i = 0;
        while (i < prog.length - 2 && p > prog[i + 1]) i++;
        const t = gsap.utils.clamp(0, 1, (p - prog[i]) / (prog[i + 1] - prog[i] || 1));
        const a = STATIONS[i];
        const b = STATIONS[i + 1];
        const min = a.min + (b.min - a.min) * t;
        if (clockRef.current) clockRef.current.textContent = clock(min);
        if (fillRef.current) fillRef.current.style.transform = `scaleX(${p})`;
        // 景色は駅の近くでは駅のもの、あいだで次の駅のものへ移っていく
        const k = gsap.utils.clamp(0, 1, (t - 0.3) / 0.4);
        gekkoState.theme = a.theme.map((v, j) => v + (b.theme[j] - v) * k) as Theme;
        const dawn = gekkoState.theme[3];
        stage.style.setProperty("--sea", hexMix("#070d22", "#34466e", dawn));
        stage.style.setProperty("--land", hexMix("#111a33", "#4b4a66", dawn));

        // 出発前は題の画面が東京の案内をかねるので、駅の案内は出さない
        const near = p < 0.03 ? -1 : prog.findIndex((v) => Math.abs(v - p) < 0.012);
        if (near !== lastAt) setAt((lastAt = near));
        const n = p < 0.03 ? -1 : prog.findIndex((v) => v > p + 0.012);
        if (n !== lastNext) setNext((lastNext = n));
      };

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: "[data-journey]",
          start: "top top",
          end: "+=1000%",
          pin: stage,
          scrub: 0.8,
          // スクロールを止めると、いちばん近い駅に停まる
          snap: { snapTo: "labels", duration: { min: 0.4, max: 1.4 }, delay: 0.15, ease: "power2.inOut" },
          onUpdate: () => update(tl.progress()),
        },
      });
      tl.to("[data-train]", { motionPath: { path, align: path, alignOrigin: [0.5, 0.5], autoRotate: 180 }, duration: 1 }, 0)
        .fromTo("[data-traveled]", { drawSVG: "0%" }, { drawSVG: "100%", duration: 1 }, 0)
        .to("[data-title-card]", { autoAlpha: 0, y: -30, duration: 0.025 }, 0.002);
      prog.forEach((p, i) => tl.addLabel(`s${i}`, p));
      tlRef.current = tl;
      update(0);

      gsap.from("[data-title-card] > *", { opacity: 0, y: 24, stagger: 0.12, duration: 1.1, ease: "expo.out", delay: 0.3 });
      fadeUp("[data-room]", q("[data-rooms]"), { stagger: 0.1 });
    },
    { scope: root },
  );

  const goTo = (i: number) => {
    const tl = tlRef.current;
    if (!tl?.scrollTrigger) return;
    lenisRef.current?.scrollTo(tl.scrollTrigger.labelToScroll(`s${i}`), { duration: 2.2 });
  };

  const st = at >= 0 ? STATIONS[at] : null;
  const r = ROOMS.find((x) => x.key === room)!;
  const left = days ? seats(days[day].getDate() + days[day].getMonth() * 31, room) : 0;

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="gekko" />
        <div ref={root} className="font-jp text-[#efe9dc]">
          <section data-journey className="relative">
            <div data-stage className="relative h-svh overflow-hidden" style={{ background: "var(--sea, #070d22)" }}>
              {/* 地図 */}
              <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
                <defs>
                  <radialGradient id="gk-glow">
                    <stop offset="0%" stopColor="#ffd98a" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#ffd98a" stopOpacity={0} />
                  </radialGradient>
                </defs>
                {Array.from({ length: 13 }, (_, i) => (
                  <line key={i} x1={-500} x2={1500} y1={i * 50 - 25} y2={i * 50 - 25} stroke="white" strokeOpacity={0.03} vectorEffect="non-scaling-stroke" />
                ))}
                <g data-cam>
                  {[HONSHU, SHIKOKU, KYUSHU].map((p, i) => (
                    <polygon key={i} points={poly(p)} fill="var(--land, #111a33)" stroke="rgba(255,255,255,0.14)" strokeWidth={0.6} strokeLinejoin="round" />
                  ))}
                  {/* 瀬戸内の島と、浜名湖、富士山 */}
                  {[
                    [372, 392, 6, 2.5],
                    [392, 396, 4, 2],
                    [410, 391, 5, 2],
                    [430, 397, 3, 1.5],
                    [352, 396, 3, 1.4],
                  ].map(([x, y, rx, ry], i) => (
                    <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="var(--land, #111a33)" stroke="rgba(255,255,255,0.14)" strokeWidth={0.4} />
                  ))}
                  <ellipse cx={646} cy={396} rx={7} ry={4} fill="var(--sea, #070d22)" />
                  <g transform="translate(752 350)">
                    <path d="M-14 6 L0 -10 L14 6 Z" fill="rgba(255,255,255,0.08)" />
                    <path d="M-4 -5.5 L0 -10 L4 -5.5 L2 -6.5 L0 -5 L-2 -6.5 Z" fill="rgba(255,255,255,0.5)" />
                  </g>
                  {LIGHTS.map((l, i) => (
                    <circle key={i} cx={l.x.toFixed(1)} cy={l.y.toFixed(1)} r={l.r.toFixed(2)} fill="#ffcf7a" opacity={0.55} />
                  ))}
                  <path id="gk-route" d={ROUTE_D} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={0.9} strokeDasharray="2 2.5" />
                  <path data-traveled d={ROUTE_D} fill="none" stroke="#ffd98a" strokeWidth={1.6} strokeLinecap="round" />
                  {STATIONS.map((s, i) => (
                    <g key={s.name} transform={`translate(${s.at[0]} ${s.at[1]})`}>
                      <circle r={2.6} fill={i === at ? "#ffd98a" : "#070d22"} stroke="#ffd98a" strokeWidth={0.9} />
                      <text y={i % 2 ? 11 : -6} textAnchor="middle" fontSize={5.5} fill="#efe9dc" className="font-mincho" style={{ fontWeight: 700 }}>
                        {s.name}
                      </text>
                    </g>
                  ))}
                  {/* 列車。前照灯の光と、客室の窓 */}
                  <g data-train>
                    <circle cx={-9} r={9} fill="url(#gk-glow)" opacity={0.5} />
                    <rect x={-8} y={-2.2} width={16} height={4.4} rx={2.2} fill="#1c2340" stroke="#ffd98a" strokeWidth={0.5} />
                    {[-5, -2, 1, 4].map((x) => (
                      <rect key={x} x={x} y={-0.9} width={1.8} height={1.8} rx={0.3} fill="#ffd98a" />
                    ))}
                  </g>
                </g>
              </svg>
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.55))]" />

              {/* 題（最初の画面だけ） */}
              <div data-title-card className="absolute inset-x-0 top-[18vh] flex max-md:top-[40svh] max-md:px-5 flex-col items-center text-center">
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#ffd98a]">SLEEPER EXPRESS GEKKO</p>
                <h1 className="mt-4 font-mincho text-[clamp(64px,11vw,170px)] leading-none font-extrabold tracking-[0.08em]">月光</h1>
                <p className="mt-5 max-w-[420px] text-[14px] leading-[2] opacity-80">
                  東京を21時半に出て、朝の出雲へ。眠っているあいだに、本州を横切る寝台列車です。
                </p>
                <p className="mt-8 font-grotesk text-[11px] tracking-[0.3em] opacity-60">SCROLL で発車</p>
              </div>

              {/* 時刻 */}
              <div className="absolute top-[18px] left-1/2 -translate-x-1/2 text-center max-sm:right-5 max-sm:left-auto max-sm:translate-x-0 max-sm:text-right">
                <p ref={clockRef} className="font-mono text-[clamp(26px,3vw,40px)] leading-none tracking-[0.05em] tabular-nums">
                  21:30
                </p>
                <p className="mt-1 text-[11px] tracking-[0.15em] opacity-60">下り 出雲行き</p>
              </div>

              {/* 駅の案内 */}
              <div className="absolute bottom-[120px] left-[max(20px,5vw)] w-[min(400px,calc(100vw-40px))] max-md:bottom-[250px]">
                <AnimatePresence mode="wait">
                  {st ? (
                    <motion.div
                      key={st.name}
                      className="rounded-[20px] border border-white/12 bg-[#070d22]/70 p-6 backdrop-blur-[12px]"
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12, transition: { duration: 0.2 } }}
                      transition={{ type: "spring", stiffness: 220, damping: 26 }}
                    >
                      <p className="font-grotesk text-[11px] font-bold tracking-[0.3em] text-[#ffd98a]">
                        {st.en} · {clock(st.min)} {st.stop}
                      </p>
                      <h2 className="mt-2 font-mincho text-[34px] leading-tight font-extrabold">{st.name}</h2>
                      <p className="mt-3 text-[13px] leading-[1.9] opacity-85">{st.body}</p>
                      <div className="mt-4 flex items-center justify-between border-t border-white/12 pt-3 text-[12px]">
                        <span className="opacity-60">{st.extra[0]}</span>
                        <span className="font-bold">{st.extra[1]}</span>
                      </div>
                      <p className="mt-2 text-[11px] opacity-50">見どころは進行方向の{st.side}側</p>
                    </motion.div>
                  ) : (
                    next > 0 && (
                      <motion.p
                        key={`next-${next}`}
                        className="text-[13px] opacity-75"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 0.75 }}
                        exit={{ opacity: 0 }}
                      >
                        つぎは <span className="font-mincho text-[20px] font-bold">{STATIONS[next].name}</span> · {clock(STATIONS[next].min)}ごろ
                      </motion.p>
                    )
                  )}
                </AnimatePresence>
              </div>

              {/* 車窓 */}
              <figure className="absolute right-[max(20px,4vw)] bottom-[110px] w-[min(440px,40vw)] max-md:top-[84px] max-md:bottom-auto max-md:w-[min(300px,70vw)]">
                <div className="relative aspect-[3/2] overflow-hidden rounded-[26px] border-[10px] border-[#171a26] shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
                  <Window />
                  {/* ガラスへの室内の映り込み */}
                  <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.08)_0%,transparent_35%,transparent_70%,rgba(255,220,160,0.06)_100%)]" />
                </div>
                <figcaption className="mt-2 text-right text-[11px] tracking-[0.15em] opacity-55">車窓 — スクロールの速さで流れます</figcaption>
              </figure>

              {/* 行程 */}
              <nav className="absolute inset-x-[max(20px,5vw)] bottom-[64px] max-md:bottom-[200px]" aria-label="停車駅">
                <div className="relative h-px bg-white/15">
                  <div ref={fillRef} className="absolute inset-0 origin-left scale-x-0 bg-[#ffd98a]" />
                  {STATIONS.map((s, i) => (
                    <button
                      key={s.name}
                      onClick={() => goTo(i)}
                      className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 p-2"
                      style={{ left: `${marks[i] * 100}%` }}
                      aria-label={`${s.name}へ`}
                    >
                      <span
                        className={`block size-2.5 rounded-full border border-[#ffd98a] transition-colors ${i === at ? "bg-[#ffd98a]" : "bg-[#070d22] group-hover:bg-[#ffd98a]/50"}`}
                      />
                      <span className="absolute top-6 left-1/2 -translate-x-1/2 text-[10px] whitespace-nowrap opacity-60 max-sm:hidden">{s.name}</span>
                    </button>
                  ))}
                </div>
              </nav>
            </div>
          </section>

          <Sleep />

          {/* 予約 */}
          <section className="relative bg-[#0d1226] px-[5vw] py-[16vh]" data-rooms>
            <p className="font-grotesk text-[11px] font-bold tracking-[0.35em] text-[#ffd98a]">RESERVATION</p>
            <h2 className="mt-3 font-mincho text-[clamp(32px,4.4vw,60px)] leading-[1.35] font-extrabold">今夜の月光に、乗る。</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {ROOMS.map((x) => (
                <button
                  key={x.key}
                  data-room
                  onClick={() => setRoom(x.key)}
                  className={`relative rounded-[20px] border p-6 text-left transition-colors ${room === x.key ? "border-[#ffd98a] bg-[#ffd98a]/8" : "border-white/12 hover:border-white/30"}`}
                  aria-pressed={room === x.key}
                >
                  <h3 className="font-mincho text-[24px] font-extrabold">{x.name}</h3>
                  <p className="mt-2 text-[13px] leading-[1.85] opacity-75">{x.body}</p>
                  <p className="mt-4 font-grotesk text-[26px]">
                    ¥{x.price.toLocaleString()}
                    <small className="text-[12px] opacity-60"> / 1室</small>
                  </p>
                </button>
              ))}
            </div>
            <div className="mt-10">
              <p className="text-[13px] font-bold">出発日</p>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-2" data-lenis-prevent>
                {(days ?? Array.from({ length: 14 }, () => null)).map((d, i) => {
                  const n = d ? seats(d.getDate() + d.getMonth() * 31, room) : 0;
                  return (
                    <button
                      key={i}
                      onClick={() => setDay(i)}
                      disabled={!d || n === 0}
                      className={`flex w-[68px] shrink-0 flex-col items-center rounded-[14px] border py-3 transition-colors disabled:opacity-35 ${
                        day === i ? "border-[#ffd98a] bg-[#ffd98a] text-[#0d1226]" : "border-white/12"
                      }`}
                    >
                      <span className="text-[11px] opacity-70">{d ? `${d.getMonth() + 1}月` : "　"}</span>
                      <span className="font-grotesk text-[22px] leading-tight">{d ? d.getDate() : "–"}</span>
                      <span className="text-[10px]">{d ? (n === 0 ? "満室" : `残り${n}`) : ""}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-white/12 pt-8">
              <p className="text-[14px] opacity-85">
                {days ? `${days[day].getMonth() + 1}月${days[day].getDate()}日 21:30 東京発` : "　"} · {r.name}
                {days && left > 0 && <span className="ml-3 text-[12px] text-[#ffd98a]">残り{left}室</span>}
              </p>
              <Magnetic>
                <a href="#" onClick={(e) => e.preventDefault()} className="block rounded-full bg-[#ffd98a] px-8 py-4 text-[15px] font-bold text-[#0d1226]">
                  ¥{r.price.toLocaleString()} で予約する
                </a>
              </Magnetic>
            </div>
            <p className="mt-6 text-[12px] opacity-45">※ 架空の寝台列車です</p>
          </section>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
