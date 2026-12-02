"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { AGES, BOOKS, EVENTS, SPREADS, bookState } from "./state";

gsap.registerPlugin(ScrollTrigger);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

/** はさみで切ったような、ぎざぎざの縁の clip-path */
function jagged(seed: number, amp = 1.2, n = 28) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const pts: string[] = [];
  const edge = (fx: (t: number) => [number, number]) => {
    for (let i = 0; i < n; i++) {
      const [x, y] = fx(i / n);
      pts.push(`${(x + (r() - 0.5) * amp).toFixed(2)}% ${(y + (r() - 0.5) * amp).toFixed(2)}%`);
    }
  };
  edge((t) => [t * 100, 0]);
  edge((t) => [100, t * 100]);
  edge((t) => [100 - t * 100, 100]);
  edge((t) => [0, 100 - t * 100]);
  return `polygon(${pts.join(",")})`;
}
function hillsClip(seed: number, base: number, peaks: number) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const pts = ["0% 100%"];
  for (let i = 0; i <= peaks * 2; i++) pts.push(`${((i / (peaks * 2)) * 100).toFixed(1)}% ${(base - (i % 2 ? 18 + r() * 14 : r() * 6)).toFixed(1)}%`);
  pts.push("100% 100%");
  return `polygon(${pts.join(",")})`;
}
const FRONT: Record<string, string> = {
  fox: "polygon(20% 100%,24% 70%,40% 64%,62% 66%,68% 50%,70% 34%,76% 44%,82% 36%,82% 52%,90% 58%,80% 64%,76% 80%,74% 100%,66% 100%,64% 86%,40% 86%,36% 100%)",
  cloud: "polygon(18% 60%,22% 48%,34% 44%,40% 34%,54% 32%,62% 40%,74% 40%,82% 50%,82% 60%)",
  train: "polygon(12% 86%,12% 58%,20% 50%,86% 50%,90% 58%,90% 86%)",
  castle: "polygon(26% 100%,26% 52%,32% 52%,32% 44%,38% 44%,38% 52%,46% 52%,46% 30%,50% 22%,54% 30%,54% 52%,62% 52%,62% 44%,68% 44%,68% 52%,74% 52%,74% 100%)",
  bread: "polygon(18% 82%,16% 66%,24% 54%,40% 48%,60% 48%,76% 54%,84% 66%,82% 82%)",
  star: "polygon(50% 18%,57% 36%,76% 36%,61% 48%,67% 66%,50% 55%,33% 66%,39% 48%,24% 36%,43% 36%)",
};

/** 切り絵の表紙。ホバーで層がはなれて、奥行きが出る */
function PaperCover({ b, i }: { b: (typeof BOOKS)[number]; i: number }) {
  const layer = "absolute inset-0 transition-transform duration-500 ease-out [filter:drop-shadow(0_4px_3px_rgba(60,40,20,0.3))]";
  return (
    <div className="relative aspect-[3/4] [perspective:900px]">
      <div className="absolute inset-0 transition-transform duration-500 ease-out transform-3d group-hover:[transform:rotateX(14deg)_rotateY(-8deg)]">
        <div className={layer} style={{ transform: "translateZ(0px)" }}>
          <div className="absolute inset-0" style={{ background: b.layers[0], clipPath: jagged(i * 7 + 3, 0.8) }} />
        </div>
        <div className={`${layer} group-hover:[transform:translateZ(26px)]`}>
          <div className="absolute inset-0" style={{ background: b.layers[1], clipPath: hillsClip(i * 13 + 5, 78, 3) }} />
        </div>
        <div className={`${layer} group-hover:[transform:translateZ(52px)]`}>
          <div className="absolute inset-0" style={{ background: b.layers[2], clipPath: FRONT[b.shape] }} />
        </div>
        <div className={`${layer} flex items-start justify-center pt-[12%] group-hover:[transform:translateZ(70px)]`}>
          <p className="rounded-full bg-[#f4ecdc] px-3 py-1 text-center font-maru text-[13px] leading-snug font-black text-[#2f2418]" style={{ clipPath: jagged(i + 40, 1.6, 10) }}>
            {b.title}
          </p>
        </div>
      </div>
    </div>
  );
}

/** 引っぱるしかけ。紙のつまみを左右にドラッグする */
function PullTab({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const drag = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    onChange(Math.min(1, Math.max(0, (e.clientX - r.left - 24) / (r.width - 48))));
  };
  return (
    <div className="mt-5">
      <p className="text-[12px] font-bold opacity-70">しかけ：{label}</p>
      <div
        ref={track}
        className="relative mt-2 h-12 touch-none rounded-[6px] bg-[#e2d3b8] shadow-[inset_0_2px_6px_rgba(60,40,20,0.25)]"
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={(e) => e.buttons && drag(e)}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onChange(Math.min(1, value + 0.1));
          if (e.key === "ArrowLeft") onChange(Math.max(0, value - 0.1));
        }}
      >
        <div className="absolute top-1/2 left-6 right-6 h-[3px] -translate-y-1/2 border-t-2 border-dashed border-[#8a5a3c]/40" />
        <div
          className="absolute top-1/2 flex h-10 w-12 -translate-y-1/2 cursor-grab items-center justify-center bg-[#d9543f] font-maru text-[13px] font-black text-white shadow-[0_3px_4px_rgba(60,40,20,0.3)] active:cursor-grabbing"
          style={{ left: `calc(${value} * (100% - 48px))`, clipPath: jagged(17, 3, 6) }}
        >
          ⇄
        </div>
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [step, setStep] = useState(-1);
  const [pull, setPull] = useState([0, 0, 0]);
  const [age, setAge] = useState<(typeof AGES)[number]>("すべて");

  useEffect(() => {
    const m = () => setCompact(window.innerWidth < 900);
    m();
    window.addEventListener("resize", m);
    bookState.p = 0;
    bookState.pull = [0, 0, 0];
    return () => window.removeEventListener("resize", m);
  }, []);
  useEffect(() => {
    bookState.pull = pull;
  }, [pull]);

  useGSAP(
    () => {
      const proxy = { p: 0 };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: "[data-book]",
          start: "top top",
          end: "+=520%",
          pin: true,
          scrub: 0.8,
          snap: { snapTo: "labels", inertia: false, duration: { min: 0.3, max: 1 }, ease: "power2.inOut" },
        },
        // scrub で遅れて進むタイムラインの側で読む（ScrollTrigger の onUpdate はスクロールした瞬間にしか呼ばれない）
        onUpdate: () => {
          bookState.p = proxy.p;
          const p = proxy.p;
          const s = p < 0.6 ? -1 : p < 1.5 ? 0 : p < 2.5 ? 1 : 2;
          setStep((v) => (v === s ? v : s));
        },
      });
      tl.addLabel("cover", 0)
        .to(proxy, { p: 1, duration: 1 })
        .addLabel("s0")
        .to({}, { duration: 0.5 })
        .to(proxy, { p: 2, duration: 1 })
        .addLabel("s1")
        .to({}, { duration: 0.5 })
        .to(proxy, { p: 3, duration: 1 })
        .addLabel("s2")
        .to({}, { duration: 0.5 });

      gsap.from("[data-cover-copy] > *", { y: 30, opacity: 0, stagger: 0.1, duration: 1, ease: "back.out(1.6)", delay: 0.3 });
      gsap.utils.toArray<HTMLElement>("[data-rise]").forEach((el) =>
        gsap.from(el, { y: 50, rotation: -2, opacity: 0, duration: 0.9, ease: "back.out(1.5)", scrollTrigger: { trigger: el, start: "top 85%" } }),
      );
    },
    { scope: root },
  );

  const card = "bg-[#f4ecdc] p-7 text-[#2f2418] shadow-[0_10px_24px_rgba(60,40,20,0.2)]";
  const books = BOOKS.filter((b) => age === "すべて" || b.age === age);

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="morino" tone="light" />
        <Scene compact={compact} />
        <div ref={root} className="relative z-10 font-maru text-[#2f2418]">
          {/* 絵本をひらく */}
          <section data-book className="relative h-svh">
            <div className="absolute top-[15vh] left-[5vw] w-[min(400px,calc(100vw-40px))] max-[899px]:top-auto max-[899px]:right-5 max-[899px]:bottom-[74px] max-[899px]:left-5 max-[899px]:w-auto">
              <AnimatePresence mode="wait">
                {step < 0 ? (
                  <motion.div key="cover" data-cover-copy initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -10 }}>
                    <p className="text-[12px] font-bold tracking-[0.3em] text-[#2f5d50]">MORINO SHOBO</p>
                    <h1 className="mt-3 text-[clamp(40px,5.4vw,76px)] leading-[1.15] font-black text-[#2f5d50]">
                      ひらくと、
                      <br />
                      たちあがる。
                    </h1>
                    <p className="mt-5 max-w-[340px] text-[15px] leading-[2] font-bold">森ノ書房は、しかけ絵本の出版社です。スクロールで、いちばん新しい1冊をひらいてみてください。</p>
                  </motion.div>
                ) : (
                  <motion.div
                    key={step}
                    className={card}
                    style={{ clipPath: jagged(step * 11 + 2, 0.9) } as CSSProperties}
                    initial={{ opacity: 0, y: 30, rotate: -3 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    exit={{ opacity: 0, y: -20, rotate: 2, transition: { duration: 0.2 } }}
                    transition={{ type: "spring", stiffness: 260, damping: 22 }}
                  >
                    <p className="text-[12px] font-bold text-[#d9543f]">
                      {step * 2 + 2}–{step * 2 + 3} ページ
                    </p>
                    <h2 className="mt-1 text-[clamp(22px,2.2vw,30px)] font-black">{SPREADS[step].title}</h2>
                    <p className="mt-3 text-[16px] leading-[2] font-bold">{SPREADS[step].text}</p>
                    <PullTab label={SPREADS[step].pull} value={pull[step]} onChange={(v) => setPull((p) => p.map((x, j) => (j === step ? v : x)))} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* 絵本の棚 */}
          <section className="relative bg-[#f4ecdc] px-[5vw] py-[14vh]">
            <div data-rise className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="text-[12px] font-bold tracking-[0.3em] text-[#2f5d50]">BOOKS</p>
                <h2 className="mt-2 text-[clamp(32px,4vw,56px)] font-black text-[#2f5d50]">切り絵の本だな</h2>
                <p className="mt-3 text-[14px] leading-[1.9] font-bold opacity-80">表紙にカーソルをのせると、紙が立ちあがります。</p>
              </div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="年齢">
                {AGES.map((a) => (
                  <button key={a} role="radio" aria-checked={age === a} onClick={() => setAge(a)} className={`px-4 py-2 text-[14px] font-black transition-colors ${age === a ? "bg-[#2f5d50] text-[#f4ecdc]" : "bg-[#e2d3b8] hover:bg-[#d8c6a6]"}`} style={{ clipPath: jagged(a.length * 5, 2.4, 8) }}>
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <motion.ul layout className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {books.map((b) => (
                  <motion.li key={b.title} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: "spring", stiffness: 240, damping: 24 }}>
                    <a href="#" onClick={(e) => e.preventDefault()} className="group block">
                      <PaperCover b={b} i={BOOKS.indexOf(b)} />
                      <p className="mt-4 text-[12px] font-bold text-[#d9543f]">
                        {b.age} ・ {b.pages}ページ
                      </p>
                      <h3 className="mt-1 text-[17px] font-black">{b.title}</h3>
                      <p className="mt-1 text-[13px] font-bold opacity-70">¥{b.price.toLocaleString()}（税込）</p>
                    </a>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          </section>

          {/* 読み聞かせ会 */}
          <section className="relative bg-[#2f5d50] px-[5vw] py-[14vh] text-[#f4ecdc]">
            <div data-rise>
              <p className="text-[12px] font-bold tracking-[0.3em] opacity-70">EVENTS</p>
              <h2 className="mt-2 text-[clamp(32px,4vw,56px)] font-black">よみきかせの会</h2>
            </div>
            <ul className="mt-10 grid gap-5 md:grid-cols-3">
              {EVENTS.map((e, i) => (
                <li key={e.title} data-rise className="bg-[#f4ecdc] p-6 text-[#2f2418]" style={{ clipPath: jagged(i * 9 + 30, 1) }}>
                  <p className="text-[34px] leading-none font-black text-[#d9543f]">
                    {e.date}
                    <span className="ml-1 text-[14px]">（{e.day}）</span>
                  </p>
                  <h3 className="mt-3 text-[18px] font-black">{e.title}</h3>
                  <p className="mt-2 text-[13px] font-bold opacity-75">
                    {e.time} ・ {e.place}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <footer className="relative bg-[#f4ecdc] px-[5vw] pt-[10vh] pb-[110px]">
            <div data-rise className="flex flex-wrap items-center justify-between gap-6">
              <p className="text-[clamp(26px,3vw,40px)] font-black text-[#2f5d50]">森ノ書房</p>
              <Magnetic>
                <a href="#" onClick={(e) => e.preventDefault()} className="block bg-[#d9543f] px-7 py-4 text-[15px] font-black text-white" style={{ clipPath: jagged(88, 2, 10) }}>
                  あたらしい絵本のおしらせを受けとる
                </a>
              </Magnetic>
            </div>
            <p className="mt-8 text-[11px] font-bold opacity-55">※ 架空の出版社です。絵本・イベントもすべて架空です</p>
          </footer>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
