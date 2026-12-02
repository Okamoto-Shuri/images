"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import { sites, type SiteMeta } from "@/lib/sites";
import { homeState } from "./state";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const HomeScene = dynamic(() => import("./HomeScene"), { ssr: false });

const STACK = [
  { name: "React Three Fiber", role: "3D表現", body: "Three.js を React コンポーネントとして記述。drei のヘルパーでマテリアルや環境光を、postprocessing でブルームやグリッチを重ねる。" },
  { name: "GSAP ScrollTrigger", role: "スクロール", body: "スクロール位置に同期したタイムライン。ピン留め、横スクロール、スクラブ、文字分割アニメーションを担当。" },
  { name: "Lenis", role: "慣性スクロール", body: "慣性のある滑らかなスクロール。その速度と進捗を 3D シーンに渡し、スクロールと映像を一体化させる。" },
  { name: "Motion", role: "UIの動き", body: "ホバー、チルト、レイアウトアニメーション、カスタムカーソル。スプリング物理で手触りのある UI に。" },
];

const blob = "absolute aspect-square w-[70%] rounded-full opacity-90 blur-[40px] transition-transform duration-800 ease-[cubic-bezier(0.2,0.8,0.2,1)]";

function SectionHead({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-[6vh] flex flex-wrap items-end justify-between gap-8">
      <h2 className="font-jp text-[clamp(44px,7vw,120px)] leading-[1.1] font-black tracking-[-0.02em]">{title}</h2>
      <p className="max-w-[380px] font-jp text-[14px] leading-[1.9] opacity-70">{children}</p>
    </div>
  );
}

function Card({ site, index }: { site: SiteMeta; index: number }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 12]), { stiffness: 200, damping: 18 });
  const gx = useTransform(mx, [-0.5, 0.5], ["0%", "100%"]);
  const gy = useTransform(my, [-0.5, 0.5], ["0%", "100%"]);
  const glare = useTransform([gx, gy], ([x, y]) => `radial-gradient(circle at ${x} ${y}, rgba(255,255,255,0.35), transparent 50%)`);

  return (
    <motion.div
      className="h-full"
      style={{ perspective: 1000 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerEnter={() => {
        homeState.target.set(site.colors[1]);
        homeState.accent.set(site.colors[2]);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }} className="h-full">
        <Link
          href={`/sites/${site.slug}`}
          className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-white/10 bg-[rgba(20,20,24,0.55)] backdrop-blur-[18px] transition-[border-color] duration-400 ease-in-out hover:border-white/35"
          data-card
        >
          <div
            className="relative grid aspect-[16/10] place-items-center overflow-hidden bg-(--c0)"
            style={
              {
                "--c0": site.colors[0],
                "--c1": site.colors[1],
                "--c2": site.colors[2],
              } as React.CSSProperties
            }
          >
            <div className={`${blob} -top-[20%] -left-[10%] animate-drift bg-(--c1) group-hover:[transform:scale(1.35)_translate(20%,10%)]`} />
            <div className={`${blob} -right-[10%] -bottom-[30%] animate-drift-slow bg-(--c2) group-hover:[transform:scale(1.3)_translate(-15%,-10%)]`} />
            <span className="relative z-1 [transform:translateZ(40px)] px-4 text-center text-[clamp(26px,2.6vw,38px)] font-extrabold tracking-[-0.02em] text-white mix-blend-difference">
              {site.name}
            </span>
            <motion.div className="pointer-events-none absolute inset-0 mix-blend-overlay" style={{ background: glare }} />
          </div>
          <div className="flex flex-1 flex-col gap-3 px-6 pt-6 pb-[26px]">
            <div className="flex justify-between font-grotesk text-[12px] tracking-[0.15em] opacity-60">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <span>{site.industry}</span>
            </div>
            <h3 className="font-jp text-[19px] leading-[1.5] font-bold">{site.tagline}</h3>
            <p className="font-jp text-[13px] leading-[1.8] opacity-70">{site.description}</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {site.highlights.map((h) => (
                <li key={h} className="rounded-full border border-white/20 px-2.5 py-[5px] font-grotesk text-[11px]">
                  {h}
                </li>
              ))}
            </ul>
            <span className="mt-auto inline-flex gap-2 pt-2.5 font-jp text-[13px] font-bold">
              サイトを見る <span className="transition-transform duration-300 ease-in-out group-hover:translate-x-1.5">→</span>
            </span>
          </div>
        </Link>
      </motion.div>
    </motion.div>
  );
}

export default function Home() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const split = SplitText.create("[data-hero-title]", { type: "lines,words,chars", mask: "lines" });
      gsap.set("[data-hero-title]", { visibility: "visible" });
      gsap.from(split.chars, { yPercent: 120, rotate: 8, duration: 1.2, ease: "expo.out", stagger: 0.035, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { y: 30, opacity: 0, duration: 1, stagger: 0.1, delay: 0.9, ease: "power3.out" });

      gsap.to("[data-hero-title]", {
        yPercent: -30,
        opacity: 0,
        ease: "none",
        scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true },
      });

      // マーキー：常に流れ続け、スクロール方向と速度で向きと勢いが変わる
      const marquee = gsap.to("[data-marquee]", { xPercent: -50, ease: "none", duration: 22, repeat: -1 });
      ScrollTrigger.create({
        onUpdate: (self) => {
          const v = self.getVelocity() / 300;
          gsap.to(marquee, { timeScale: gsap.utils.clamp(-6, 6, v || self.direction), duration: 0.3, overwrite: true });
        },
      });

      gsap.set("[data-card]", { opacity: 0 });
      ScrollTrigger.batch("[data-card]", {
        start: "top 90%",
        onEnter: (els) => gsap.fromTo(els, { y: 80, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 1, ease: "power4.out", overwrite: true }),
      });

      gsap.from("[data-stack-item]", {
        y: 60,
        opacity: 0,
        stagger: 0.1,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: { trigger: "[data-stack]", start: "top 75%" },
      });
    },
    { scope: root }
  );

  const marqueeWords = ["REACT THREE FIBER", "DREI", "POSTPROCESSING", "GSAP", "SCROLLTRIGGER", "LENIS", "MOTION", "NEXT.JS"];

  return (
    <SmoothScroll>
      <HomeScene />
      <div ref={root} className="relative z-1 font-syne">
        <header className="fixed top-[22px] right-7 left-7 z-10 flex justify-between font-grotesk text-[11px] tracking-[0.25em] mix-blend-difference">
          <span>DYNAMIC WEB SHOWCASE</span>
          <span className="max-sm:hidden">架空ブランド{sites.length}サイト — 2026</span>
        </header>

        <section className="flex min-h-svh flex-col justify-center px-[6vw] pt-[18vh] pb-[8vh]" data-hero>
          <p className="mb-8 font-grotesk text-[12px] tracking-[0.4em] opacity-70">動きのあるWebサイト集</p>
          <h1 className="text-[clamp(40px,8.4vw,170px)] leading-[1.15] font-extrabold tracking-[-0.04em]" data-hero-title data-intro>
            <span className="font-jp tracking-[-0.02em]">動く、</span>
            <br />
            <em className="pr-[0.1em] font-jp font-black text-[#ff9ce3] not-italic">Webサイト。</em>
          </h1>
          <div className="mt-12 font-jp text-[clamp(15px,1.4vw,19px)] leading-[1.9] opacity-85" data-hero-sub>
            <p>R3F × GSAP ScrollTrigger × Lenis × Motion で作る、</p>
            <p>「動く」Webサイトのデモ{sites.length}選。</p>
            <p className="mt-10 flex items-center gap-3.5 font-grotesk text-[11px] tracking-[0.3em]">
              <span className="inline-block h-px w-15 origin-left animate-line bg-current" /> <span className="font-jp tracking-[0.2em]">スクロールして見る</span>
            </p>
          </div>
        </section>

        <div className="overflow-hidden border-y border-white/15 bg-[#050505]/40 py-[22px] backdrop-blur-[6px]">
          <div className="flex w-max gap-10 text-[clamp(28px,4vw,56px)] font-bold whitespace-nowrap" data-marquee>
            {[...marqueeWords, ...marqueeWords].map((w, i) => (
              <span key={i} className="inline-flex items-center gap-10">
                {w} <i className="text-[0.6em] text-[#ff9ce3] not-italic">✦</i>
              </span>
            ))}
          </div>
        </div>

        <section className="px-[5vw] pt-[16vh] pb-[10vh]" id="works">
          <SectionHead title="作品">カードにカーソルを乗せると背景のオブジェが各サイトの色に変わります。クリックでサイトへ。</SectionHead>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,380px),1fr))] gap-7">
            {sites.map((site, i) => (
              <Card key={site.slug} site={site} index={i} />
            ))}
          </div>
        </section>

        <section className="px-[5vw] pt-[16vh] pb-[10vh]" data-stack>
          <SectionHead title="技術構成">すべてのサイトは同じ技術の組み合わせで作られています。</SectionHead>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-px border border-white/15 bg-white/15">
            {STACK.map((t) => (
              <div key={t.name} className="bg-[#050505]/75 px-7 pt-9 pb-11 backdrop-blur-[10px]" data-stack-item>
                <span className="font-grotesk text-[11px] tracking-[0.3em] text-[#ff9ce3]">{t.role}</span>
                <h3 className="mt-3.5 mb-4 text-[26px] leading-[1.1] font-bold">{t.name}</h3>
                <p className="font-jp text-[13px] leading-[1.9] opacity-70">{t.body}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="px-[5vw] pt-[14vh] pb-[12vh] text-center">
          <p className="font-jp text-[clamp(40px,7.4vw,130px)] leading-[1.3] font-black">次は、あなたのサイトを。</p>
          <p className="mt-12 font-jp text-[12px] opacity-50">※ 掲載しているブランド・製品・数値はすべて架空のデモ用です。</p>
        </footer>
      </div>
    </SmoothScroll>
  );
}
