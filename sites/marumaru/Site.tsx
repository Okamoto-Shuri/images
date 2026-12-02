"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Accordion from "@/components/Accordion";
import Magnetic from "@/components/Magnetic";
import { lenisRef } from "@/lib/scroll";
import { FAQ, P, STAGES, clayState, type Member } from "./data";

gsap.registerPlugin(ScrollTrigger);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// 粘土のようにふくらんだカードと文字
const puffy = "rounded-[32px] shadow-[inset_0_-8px_0_rgba(120,80,50,0.08),inset_0_4px_0_rgba(255,255,255,0.7),0_16px_34px_rgba(160,110,80,0.18)]";
const clayText = "[text-shadow:0_2px_0_rgba(255,255,255,0.6),0_6px_0_#d9705f,0_12px_20px_rgba(160,90,60,0.3)]";
const AMOUNTS = [
  { v: 500, k: 0.55 },
  { v: 1000, k: 1 },
  { v: 2000, k: 1.85 },
];
const MEMBERS: { key: Member; name: string; max: number }[] = [
  { key: "adult", name: "おとな", max: 3 },
  { key: "kid", name: "こども", max: 4 },
  { key: "pet", name: "ペット", max: 3 },
];

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [stage, setStage] = useState(0);
  const [compact, setCompact] = useState(false);
  const [family, setFamily] = useState<Member[]>(["adult", "adult", "kid"]);
  const [age, setAge] = useState(34);
  const [amount, setAmount] = useState(1000);
  const [hospital, setHospital] = useState(true);
  const [cancer, setCancer] = useState(false);

  useEffect(() => {
    const m = () => setCompact(window.innerWidth < 900);
    m();
    window.addEventListener("resize", m);
    clayState.stage = 0;
    clayState.family = 0;
    return () => window.removeEventListener("resize", m);
  }, []);

  useGSAP(
    () => {
      const N = STAGES.length;
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: "[data-life]",
          start: "top top",
          end: `+=${(N - 1) * 90}%`,
          pin: true,
          scrub: 0.5,
          snap: { snapTo: 1 / (N - 1), inertia: false, duration: { min: 0.3, max: 0.8 }, ease: "power2.inOut" },
          onUpdate: (s) => {
            clayState.stage = s.progress * (N - 1);
            const i = Math.round(clayState.stage);
            setStage((v) => (v === i ? v : i));
          },
        },
      });
      tl.to({}, { duration: 1 });
      tlRef.current = tl;

      ScrollTrigger.create({
        trigger: "[data-family]",
        start: "top 60%",
        end: "bottom 40%",
        onToggle: (s) => gsap.to(clayState, { family: s.isActive ? 1 : 0, duration: 1, ease: "power2.inOut" }),
      });
      gsap.from("[data-hero] > *", { y: 50, scale: 0.9, opacity: 0, stagger: 0.1, duration: 1, ease: "back.out(2)", delay: 0.3 });
      gsap.utils.toArray<HTMLElement>("[data-pop]").forEach((el) =>
        gsap.from(el, { y: 60, scale: 0.92, opacity: 0, duration: 0.9, ease: "back.out(1.8)", scrollTrigger: { trigger: el, start: "top 85%" } }),
      );
    },
    { scope: root },
  );

  const goStage = (i: number) => {
    const st = tlRef.current?.scrollTrigger;
    if (st) lenisRef.current?.scrollTo(st.start + (st.end - st.start) * (i / (STAGES.length - 1)), { duration: 1.2 });
  };
  const count = (k: Member) => family.filter((f) => f === k).length;
  const add = (k: Member) => setFamily((f) => (f.length >= 8 || count(k) >= MEMBERS.find((x) => x.key === k)!.max ? f : [...f, k]));
  const remove = (k: Member) =>
    setFamily((f) => {
      const i = f.lastIndexOf(k);
      if (i < 0 || (k === "adult" && count("adult") <= 1)) return f;
      return f.filter((_, j) => j !== i);
    });

  // 保険料（すべて架空の計算）
  const adults = count("adult");
  const kids = count("kid");
  const pets = count("pet");
  const k = AMOUNTS.find((a) => a.v === amount)!.k;
  const lines = [
    { name: `死亡保障 ${amount.toLocaleString()}万円`, n: adults, yen: Math.round((900 + (age - 20) * 55) * k) },
    ...(hospital ? [{ name: "医療保険", n: adults, yen: 1100 + (age - 20) * 30 }] : []),
    ...(cancer ? [{ name: "がん保険", n: adults, yen: 600 + (age - 20) * 40 }] : []),
    ...(kids ? [{ name: "こども医療", n: kids, yen: 700 }] : []),
    ...(pets ? [{ name: "ペット保険", n: pets, yen: 1400 }] : []),
  ];
  const total = lines.reduce((s, l) => s + l.n * l.yen, 0);
  const st = STAGES[stage];

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="marumaru" tone="light" />
        <Scene family={family} compact={compact} />
        <div ref={root} className="relative z-10 font-maru text-[#5a4636]">
          {/* ヒーロー */}
          <section className="relative flex h-svh items-center px-[6vw] max-[899px]:items-start max-[899px]:pt-[90px]">
            <div data-hero className="max-w-[520px]">
              <p className="inline-block rounded-full bg-white/70 px-4 py-1.5 text-[12px] font-bold tracking-[0.2em] backdrop-blur">MARUMARU LIFE</p>
              <h1 className={`mt-5 text-[clamp(56px,8vw,118px)] leading-[1.02] font-black text-[#f08a7e] ${clayText}`}>
                まるまる
                <br />
                生命
              </h1>
              <p className="mt-6 text-[clamp(18px,1.8vw,24px)] font-bold">人生は、こねて、かたちになる。</p>
              <p className="mt-3 max-w-[400px] text-[14px] leading-[2] font-medium opacity-80">暮らしが変わるたびに、保険もこねなおす。ジオラマは、押すとぷにっとへこみます。</p>
            </div>
          </section>

          {/* 人生の段階 */}
          <section data-life className="relative h-svh">
            <div className="absolute top-[14vh] left-[6vw] w-[min(440px,calc(100vw-40px))] max-[899px]:top-auto max-[899px]:right-5 max-[899px]:bottom-[76px] max-[899px]:left-5 max-[899px]:w-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={stage}
                  className={`bg-[#fffaf4] p-7 max-[899px]:p-5 ${puffy}`}
                  initial={{ opacity: 0, y: 30, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -20, scale: 0.96, transition: { duration: 0.18 } }}
                  transition={{ type: "spring", stiffness: 320, damping: 20 }}
                >
                  <p className="text-[13px] font-bold text-[#f08a7e]">
                    {String(stage + 1).padStart(2, "0")} ・ {st.age}
                  </p>
                  <h2 className="mt-1 text-[clamp(28px,3vw,40px)] font-black">{st.name}</h2>
                  <p className="mt-3 text-[14px] leading-[1.95] font-medium max-[899px]:text-[13px]">{st.body}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {st.cover.map((c) => (
                      <span key={c} className="rounded-full bg-[#a8d8c0] px-3 py-1 text-[12px] font-bold shadow-[inset_0_-3px_0_rgba(0,0,0,0.08)]">
                        {c}
                      </span>
                    ))}
                  </div>
                  <p className="mt-4 text-[12px] font-bold opacity-70">
                    このころの保険料の目安 <span className="text-[18px] font-black text-[#5a4636] opacity-100">¥{st.avg.toLocaleString()}</span> /月
                  </p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-5 flex gap-2 max-[899px]:hidden">
                {STAGES.map((s, i) => (
                  <button key={s.name} onClick={() => goStage(i)} aria-label={s.name} className={`h-3 rounded-full transition-[width,background-color] duration-300 ${i === stage ? "w-10 bg-[#f08a7e]" : "w-3 bg-[#5a4636]/20 hover:bg-[#5a4636]/40"}`} />
                ))}
              </div>
            </div>
          </section>

          {/* 家族をつくる */}
          <section data-family className="relative px-[6vw] py-[16vh]">
            <div className="grid gap-8 lg:w-[55%]">
              <div data-pop className={`bg-[#fffaf4]/92 p-7 ${puffy}`}>
                <p className="text-[12px] font-bold tracking-[0.2em] text-[#f08a7e]">SIMULATION</p>
                <h2 className={`mt-2 text-[clamp(32px,4vw,56px)] leading-[1.2] font-black text-[#f08a7e] ${clayText}`}>家族を、こねる。</h2>
                <p className="mt-4 text-[14px] leading-[2] font-medium">人数を足すと、島の広場に粘土の家族がふえていきます。</p>
              </div>
              <div data-pop className={`bg-[#fffaf4] p-6 ${puffy}`}>
                <div className="grid gap-3 sm:grid-cols-3">
                  {MEMBERS.map((mb) => (
                    <div key={mb.key} className="flex items-center justify-between rounded-[22px] bg-[#f6efe6] p-3 shadow-[inset_0_3px_6px_rgba(120,80,50,0.12)]">
                      <span className="text-[15px] font-black">{mb.name}</span>
                      <span className="flex items-center gap-2">
                        <button onClick={() => remove(mb.key)} aria-label={`${mb.name}をへらす`} className="size-8 rounded-full bg-white text-[18px] font-black shadow-[inset_0_-3px_0_rgba(0,0,0,0.08),0_3px_6px_rgba(0,0,0,0.08)] active:translate-y-0.5">
                          −
                        </button>
                        <span className="w-4 text-center text-[18px] font-black">{count(mb.key)}</span>
                        <button onClick={() => add(mb.key)} aria-label={`${mb.name}をふやす`} className="size-8 rounded-full bg-[#f08a7e] text-[18px] font-black text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.12),0_3px_6px_rgba(0,0,0,0.1)] active:translate-y-0.5">
                          ＋
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-6">
                  <label htmlFor="mm-age" className="text-[14px] font-black">
                    あなたの年齢：{age}歳
                  </label>
                  <input id="mm-age" type="range" min={20} max={65} value={age} onChange={(e) => setAge(Number(e.target.value))} className="mt-2 w-full accent-[#f08a7e]" />
                </div>
                <p className="mt-5 text-[14px] font-black">死亡保障の金額</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AMOUNTS.map((a) => (
                    <button key={a.v} onClick={() => setAmount(a.v)} aria-pressed={amount === a.v} className={`rounded-full px-4 py-2 text-[14px] font-bold transition-colors ${amount === a.v ? "bg-[#5a4636] text-white" : "bg-[#f6efe6] hover:bg-[#efe4d6]"}`}>
                      {a.v.toLocaleString()}万円
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-5 text-[14px] font-bold">
                  {[
                    ["医療保険", hospital, setHospital],
                    ["がん保険", cancer, setCancer],
                  ].map(([l, v, set]) => (
                    <label key={l as string} className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={v as boolean} onChange={(e) => (set as (b: boolean) => void)(e.target.checked)} className="size-5 accent-[#f08a7e]" />
                      {l as string}
                    </label>
                  ))}
                </div>
                <dl className="mt-6 space-y-2 border-t-2 border-dashed border-[#5a4636]/20 pt-4 text-[13px] font-bold">
                  {lines.map((l) => (
                    <div key={l.name} className="flex justify-between">
                      <dt>
                        {l.name} <span className="opacity-60">× {l.n}</span>
                      </dt>
                      <dd>¥{(l.n * l.yen).toLocaleString()}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 flex items-end justify-between">
                  <p className="text-[14px] font-black">家族みんなで</p>
                  <motion.p key={total} className="text-[clamp(38px,4vw,54px)] leading-none font-black text-[#f08a7e]" initial={{ scale: 1.15 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 12 }}>
                    ¥{total.toLocaleString()}
                    <span className="text-[14px] text-[#5a4636]">/月</span>
                  </motion.p>
                </div>
              </div>
            </div>
          </section>

          {/* よくある質問 */}
          <section className="relative px-[6vw] py-[12vh]">
            <div data-pop className={`bg-[#fffaf4]/95 p-8 lg:w-[55%] ${puffy}`}>
              <h2 className="text-[clamp(26px,3vw,38px)] font-black">よくある質問</h2>
              <div className="mt-4">
                <Accordion
                  items={FAQ}
                  itemClass="border-b-2 border-dashed border-[#5a4636]/15"
                  buttonClass="py-4 text-[15px] font-black"
                  bodyClass="pb-5 text-[14px] leading-[1.95] font-medium opacity-85"
                  iconClass="flex size-8 items-center justify-center rounded-full bg-[#a8d8c0] text-[20px]"
                />
              </div>
            </div>
          </section>

          <footer className="relative px-[6vw] pt-[8vh] pb-[120px]">
            <div data-pop className={`flex flex-wrap items-center justify-between gap-6 bg-[#f08a7e] p-8 text-white lg:w-[55%] ${puffy}`}>
              <p className="text-[clamp(22px,2.4vw,30px)] font-black">まずは、無料で相談する。</p>
              <Magnetic>
                <a href="#" onClick={(e) => e.preventDefault()} className="block rounded-full bg-white px-7 py-3.5 text-[15px] font-black text-[#f08a7e] shadow-[inset_0_-4px_0_rgba(0,0,0,0.08)]">
                  相談を予約する
                </a>
              </Magnetic>
            </div>
            <p className="mt-6 text-[11px] font-bold opacity-60">※ 架空の保険会社です。保険料の計算もすべて架空です</p>
          </footer>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
