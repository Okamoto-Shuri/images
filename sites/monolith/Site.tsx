"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { charsIn, fadeUp } from "@/lib/anim";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Study from "./Study";
import { monolithState, resetMonolithState } from "./state";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const PROJECTS = [
  { name: "静寂の塔", place: "東京", year: "2025", kind: "集合住宅", pattern: "repeating-linear-gradient(90deg,#111 0 2px,#e9e7e2 2px 18px)" },
  { name: "フィヨルド図書館", place: "オスロ", year: "2024", kind: "公共図書館", pattern: "repeating-linear-gradient(0deg,#c8452c 0 40px,#111 40px 44px)" },
  { name: "コンクリートの庭", place: "京都", year: "2023", kind: "美術館", pattern: "radial-gradient(circle at 30% 40%,#e9e7e2 0 20%,#111 21% 40%,#c8452c 41%)" },
  { name: "軸のパビリオン", place: "ミラノ", year: "2022", kind: "展示施設", pattern: "conic-gradient(from 45deg,#111,#e9e7e2,#111,#c8452c,#111)" },
  { name: "灰色の港", place: "釜山", year: "2021", kind: "オフィス", pattern: "repeating-linear-gradient(45deg,#111 0 10px,#8a8780 10px 20px)" },
];

const PROCESS = [
  { t: "対話", d: "2〜4週", b: "敷地を歩き、使う人の一日を聞き取ります。要望書よりも、雑談から多くを学びます。" },
  { t: "基本構想", d: "1〜2か月", b: "模型を20案以上つくり、光の入り方と動線で比べます。ここで方向性を決めます。" },
  { t: "設計", d: "3〜6か月", b: "構造・設備の専門家と並走し、コストと工期を毎週共有しながら図面に落とし込みます。" },
  { t: "監理", d: "工事期間中", b: "週に一度は現場へ。素材の色やディテールは、実物を見て最終判断します。" },
  { t: "竣工後", d: "10年間", b: "引き渡し後も、年に一度の点検と使い方の相談を続けます。" },
];

const SERVICES = [
  { t: "住宅", b: "戸建て・集合住宅。都市の狭小地も得意です。" },
  { t: "オフィス", b: "働き方の調査から始める、本社・拠点の設計。" },
  { t: "公共建築", b: "図書館、美術館、学校。コンペへの参加も。" },
  { t: "改修・再生", b: "古いビルや倉庫を、壊さずに生まれ変わらせる。" },
];

const NEWS = [
  { d: "2026.08", t: "「コンクリートの庭」が日本建築学会賞を受賞しました" },
  { d: "2026.06", t: "オスロ事務所を移転しました" },
  { d: "2026.04", t: "新卒・中途の設計スタッフを募集しています" },
  { d: "2026.02", t: "作品集『光と重さ』を刊行しました" },
];

const label = "mb-12 font-mono text-[13px] tracking-[0.1em]";
const h2 = "font-jp text-[clamp(32px,4.6vw,72px)] leading-[1.3] font-black tracking-[-0.02em]";
const rowMeta = "font-jp text-[13px] max-[800px]:hidden";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 300, damping: 30 });
  const y = useSpring(useMotionValue(0), { stiffness: 300, damping: 30 });

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      charsIn("[data-logo]", { stagger: 0.06, duration: 1.3, delay: 0.3 });
      gsap.from("[data-hero-line]", { scaleX: 0, transformOrigin: "left", duration: 1.6, ease: "expo.inOut", delay: 0.2 });
      gsap.from("[data-hero-meta] > *", { opacity: 0, y: 14, stagger: 0.08, delay: 1 });

      const split = SplitText.create("[data-statement]", { type: "lines", mask: "lines" });
      gsap.from(split.lines, {
        yPercent: 100,
        stagger: 0.12,
        duration: 1.2,
        ease: "power4.out",
        scrollTrigger: { trigger: "[data-statement]", start: "top 75%" },
      });

      gsap.from("[data-row]", {
        clipPath: "inset(0 100% 0 0)",
        stagger: 0.08,
        duration: 1.1,
        ease: "power4.inOut",
        scrollTrigger: { trigger: "[data-projects]", start: "top 70%" },
      });

      // 光の設計室の節：入ると都市の波が止まり、カメラが模型に寄る
      ScrollTrigger.create({
        trigger: "[data-study]",
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const p = self.progress;
          monolithState.study = gsap.utils.clamp(0, 1, Math.min((p - 0.1) / 0.18, (0.9 - p) / 0.18));
        },
        onLeave: () => (monolithState.study = 0),
        onLeaveBack: () => (monolithState.study = 0),
      });
      gsap.from("[data-study-panel]", { x: -60, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: "[data-study]", start: "top 40%" } });

      gsap.from("[data-process-line]", {
        scaleX: 0,
        transformOrigin: "left",
        ease: "none",
        scrollTrigger: { trigger: "[data-process]", start: "top 70%", end: "bottom 70%", scrub: true },
      });
      fadeUp("[data-process-item]", q("[data-process]"), { stagger: 0.12 });
      fadeUp("[data-service]", q("[data-services]"), { stagger: 0.08 });
      gsap.from("[data-news]", {
        clipPath: "inset(0 100% 0 0)",
        stagger: 0.08,
        duration: 1,
        ease: "power4.inOut",
        scrollTrigger: { trigger: "[data-newslist]", start: "top 75%" },
      });
      return resetMonolithState;
    },
    { scope: root }
  );

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="monolith" tone="light" />
      <main
        ref={root}
        className="relative z-1 font-jp text-[#111]"
        onPointerMove={(e) => {
          x.set(e.clientX);
          y.set(e.clientY);
        }}
      >
        <section className="flex h-svh flex-col justify-end px-[4vw] pb-[8vh]">
          <h1 className="font-inter text-[clamp(64px,15.5vw,290px)] leading-[0.8] font-black tracking-[-0.06em]" data-logo data-intro>
            MONOLITH
          </h1>
          <div className="mt-[3vh] mb-[2vh] h-0.5 bg-[#111]" data-hero-line />
          <div className="flex justify-between text-[14px]" data-hero-meta>
            <span>建築設計事務所</span>
            <span>東京 ／ オスロ</span>
            <span>2009年設立</span>
          </div>
        </section>

        <section className="min-h-svh bg-[rgba(233,231,226,0.88)] px-[4vw] py-[18vh] backdrop-blur-[6px]">
          <p className={label}>(01) 理念</p>
          <h2 className="text-[clamp(40px,6.4vw,110px)] leading-[1.2] font-black tracking-[-0.03em]" data-statement>
            鳴りやまない都市に、
            <br />
            静けさを
            <br />
            建てる。
          </h2>
          <p className="mt-16 ml-auto max-w-[480px] text-[16px] leading-loose">
            騒がしい都市に、静けさの塊を置く。私たちは、光と影と素材だけで語る建築をつくります。装飾を削ぎ落とした先に残るものが、長く使われる建物の条件だと考えています。
          </p>
        </section>

        <section className="bg-[#111] px-[4vw] py-[14vh] text-[#e9e7e2]" data-projects>
          <p className={label}>(02) 主な作品</p>
          <ul>
            {PROJECTS.map((p, i) => (
              <li
                key={p.name}
                className="grid cursor-pointer grid-cols-[60px_1fr_160px_160px] items-baseline gap-4 border-t border-[rgba(233,231,226,0.25)] py-7 transition-[padding,color] duration-400 ease-[cubic-bezier(0.2,0.8,0.2,1)] last:border-b hover:pl-6 hover:text-[#c8452c] max-[800px]:grid-cols-[40px_1fr]"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                data-row
              >
                <span className="font-mono text-[12px]">0{i + 1}</span>
                <span className="text-[clamp(28px,4.4vw,64px)] font-black tracking-[-0.02em]">{p.name}</span>
                <span className={rowMeta}>{p.kind}</span>
                <span className={rowMeta}>
                  {p.place}・{p.year}年
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* 光の設計室：カメラが模型に寄り、太陽を動かして影を確かめる */}
        <section className="relative h-[260svh]" data-study>
          <div className="pointer-events-none sticky top-0 flex h-svh items-center px-[4vw] max-md:items-end max-md:pb-20">
            <Study />
          </div>
        </section>

        <section className="bg-[rgba(233,231,226,0.9)] px-[4vw] py-[16vh] backdrop-blur-[6px]" data-process>
          <p className={label}>(04) 設計の進め方</p>
          <h2 className={`${h2} mb-16`}>
            最初の一年は、
            <br />
            ほとんど線を引きません。
          </h2>
          <div className="mb-10 h-1 bg-[#c8452c]" data-process-line />
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-8">
            {PROCESS.map((p, i) => (
              <li key={p.t} data-process-item>
                <span className="font-mono text-[12px]">STEP 0{i + 1}</span>
                <h3 className="mt-2 text-[28px] font-black">{p.t}</h3>
                <p className="mt-1 text-[13px] text-[#c8452c]">{p.d}</p>
                <p className="mt-4 text-[14px] leading-[1.9]">{p.b}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="px-[4vw] py-[16vh]" data-services>
          <p className={label}>(05) 業務領域</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] border-t-2 border-[#111]">
            {SERVICES.map((s) => (
              <motion.div
                key={s.t}
                className="border-b border-[#111] bg-[rgba(233,231,226,0.8)] p-8 backdrop-blur-[4px] sm:border-r"
                whileHover={{ backgroundColor: "#111", color: "#e9e7e2" }}
                transition={{ duration: 0.25 }}
                data-service
              >
                <h3 className="text-[clamp(30px,3vw,44px)] font-black">{s.t}</h3>
                <p className="mt-6 text-[14px] leading-[1.9]">{s.b}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="bg-[rgba(233,231,226,0.9)] px-[4vw] py-[14vh] backdrop-blur-[6px]" data-newslist>
          <p className={label}>(06) お知らせ</p>
          <ul>
            {NEWS.map((n) => (
              <li key={n.t} className="grid grid-cols-[120px_1fr] gap-6 border-t border-[#111]/30 py-6 last:border-b max-sm:grid-cols-1 max-sm:gap-1" data-news>
                <span className="font-mono text-[13px]">{n.d}</span>
                <a href="#" className="text-[17px] font-bold hover:text-[#c8452c]">
                  {n.t}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <footer className="min-h-svh bg-[#111] px-[4vw] pt-[16vh] pb-[20vh] text-[#e9e7e2]">
          <p className={label}>(07) お問い合わせ</p>
          <p className="mb-10 max-w-[560px] leading-[1.9]">敷地が決まっていない段階からのご相談も歓迎しています。初回の面談は無料です。</p>
          <a className="border-b-4 border-[#c8452c] font-inter text-[clamp(34px,7vw,120px)] font-extrabold tracking-[-0.04em] break-all" href="#">
            hello@monolith.example
          </a>
          <dl className="mt-16 grid max-w-[720px] grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-8 text-[14px] leading-[1.9]">
            <div>
              <dt className="opacity-50">東京事務所</dt>
              <dd>東京都港区南青山 0-0-0</dd>
            </div>
            <div>
              <dt className="opacity-50">オスロ事務所</dt>
              <dd>Tjuvholmen 0, Oslo</dd>
            </div>
          </dl>
          <p className="mt-12 text-[12px] opacity-50">※ 架空の設計事務所です</p>
        </footer>

        <AnimatePresence>
          {hover !== null && (
            <motion.div
              className="pointer-events-none fixed top-0 left-0 z-50 -mt-[110px] -ml-40 grid h-[220px] w-80 [place-items:end_start] p-4 shadow-[0_30px_60px_rgba(0,0,0,0.4)]"
              style={{ x, y, background: PROJECTS[hover].pattern }}
              initial={{ scale: 0, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0, rotate: 8 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
            >
              <span className="bg-[#111] px-2.5 py-1.5 text-[13px] text-[#e9e7e2]">{PROJECTS[hover].name}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </SmoothScroll>
  );
}
