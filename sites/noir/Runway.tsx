"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";

export type Look = { n: string; name: string; bg: string };
type Shot = { look: Look; id: number; time: string; tilt: number };

/** シャッター音：短いノイズを2回、高い音域だけ通して鳴らす */
function shutter() {
  try {
    const ctx = new AudioContext();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (i < d.length * 0.3 || i > d.length * 0.6 ? 1 : 0.1);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 2500;
    const g = ctx.createGain();
    g.gain.value = 0.25;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
    src.onended = () => ctx.close();
  } catch {}
}

// 真っ暗なランウェイ。カーソルがスポットライトになり、スクロールでモデルが奥から歩いてくる。クリックでフラッシュを焚いて撮る
export default function Runway({ looks }: { looks: Look[] }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const figs = useRef<HTMLDivElement[]>([]);
  const vis = useRef<number[]>(looks.map(() => 0));
  const [shots, setShots] = useState<Shot[]>([]);
  const [flash, setFlash] = useState(0);

  useGSAP(
    () => {
      const n = looks.length;
      ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          // ひとりずつ、奥の小さな姿から手前へ歩いてきて、横へ抜けていく
          const p = self.progress * (n + 0.4) - 0.2;
          figs.current.forEach((el, i) => {
            const t = p - i;
            const walk = gsap.utils.clamp(0, 1, t / 1.15);
            const scale = 0.22 + walk * 1.05;
            const fadeIn = gsap.utils.clamp(0, 1, t / 0.25);
            const fadeOut = 1 - gsap.utils.clamp(0, 1, (t - 1.05) / 0.25);
            const o = Math.min(fadeIn, fadeOut);
            vis.current[i] = o * walk;
            const side = i % 2 ? 1 : -1;
            gsap.set(el, {
              scale,
              xPercent: -50 + side * walk * walk * 60,
              yPercent: -50 + walk * 12,
              opacity: o,
              zIndex: Math.round(walk * 100),
              // 歩くたびに少し上下する
              y: Math.abs(Math.sin(t * 18)) * -6 * walk,
            });
          });
        },
      });
    },
    { scope: section }
  );

  const move = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    stage.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
    stage.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const shoot = (e: React.MouseEvent) => {
    // カーソルの下にいるモデル、いなければいちばん手前のモデルを撮る
    let pick = -1;
    figs.current.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (vis.current[i] > 0.2 && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) {
        if (pick < 0 || vis.current[i] > vis.current[pick]) pick = i;
      }
    });
    if (pick < 0) pick = vis.current.indexOf(Math.max(...vis.current));
    shutter();
    setFlash((f) => f + 1);
    if (vis.current[pick] < 0.15) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    setShots((s) => [{ look: looks[pick], id: now.getTime(), time, tilt: (Math.random() - 0.5) * 8 }, ...s].slice(0, 6));
  };

  return (
    <>
      <section ref={section} className="relative h-[520svh]" data-runway>
        <div
          ref={stage}
          className="sticky top-0 h-svh overflow-hidden bg-[#050505] [--mx:50%] [--my:50%]"
          onPointerMove={move}
          onClick={shoot}
          data-cursor="撮る"
        >
          {/* 床：奥へ消えていくランウェイの線 */}
          <div className="absolute inset-x-0 bottom-0 h-[55%] origin-bottom [transform:perspective(600px)_rotateX(62deg)] bg-[repeating-linear-gradient(90deg,transparent_0_calc(50%-120px),rgba(184,155,114,0.35)_calc(50%-120px)_calc(50%-118px),transparent_calc(50%-118px)_calc(50%+118px),rgba(184,155,114,0.35)_calc(50%+118px)_calc(50%+120px),transparent_calc(50%+120px))]" />
          {looks.map((l, i) => (
            <div
              key={l.n}
              ref={(el) => {
                if (el) figs.current[i] = el;
              }}
              className="absolute top-1/2 left-1/2 aspect-[3/4.4] h-[62vh] opacity-0 will-change-transform"
            >
              <div className="size-full" style={{ background: l.bg }} />
              <p className="mt-3 flex justify-between font-inter text-[11px] tracking-[0.25em] text-[#f1ece4]/70">
                <span>LOOK {l.n}</span>
                <span className="font-jp">{l.name}</span>
              </p>
            </div>
          ))}
          {/* 闇：スポットライトの円の中だけ透ける */}
          <div className="pointer-events-none absolute inset-0 z-200 bg-[radial-gradient(circle_min(22vw,240px)_at_var(--mx)_var(--my),rgba(255,236,200,0.06)_0%,rgba(5,5,5,0.35)_45%,rgba(5,5,5,0.965)_100%)]" />
          <div className="pointer-events-none absolute top-[12vh] left-[4vw] z-210">
            <span className="font-jp text-[12px] tracking-[0.35em] text-[#b89b72]">ランウェイ</span>
            <h2 className="mt-4 font-serif text-[clamp(40px,5vw,90px)] leading-[1.1]">
              闇の中を、
              <br />
              <em className="text-[#b89b72]">照らして見る。</em>
            </h2>
            <p className="mt-4 max-w-[320px] font-jp text-[13px] leading-[1.9] opacity-70">
              カーソルが照明です。スクロールするとモデルが歩いてきます。気に入ったルックはクリックで撮影。
            </p>
          </div>
          <AnimatePresence>
            {flash > 0 && (
              <motion.div
                key={flash}
                className="pointer-events-none absolute inset-0 z-220 bg-white"
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            )}
          </AnimatePresence>
          <p className="pointer-events-none absolute right-[4vw] bottom-[12vh] z-210 font-inter text-[12px] tracking-[0.3em] text-[#f1ece4]/60">
            SHOTS {String(shots.length).padStart(2, "0")} / 06
          </p>
        </div>
      </section>

      {/* 撮ったルックのコンタクトシート */}
      <section className="px-[4vw] py-[14vh]">
        <span className="font-jp text-[12px] tracking-[0.35em] text-[#b89b72]">コンタクトシート</span>
        <h2 className="mt-6 font-jp text-[clamp(32px,4.4vw,68px)] leading-[1.35] font-medium">あなたが撮ったルック。</h2>
        {shots.length === 0 ? (
          <p className="mt-8 leading-[1.9] opacity-60">まだ1枚も撮っていません。上のランウェイでクリックすると、ここに焼き付けられます。</p>
        ) : (
          <div className="mt-12 grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-8">
            <AnimatePresence initial={false}>
              {shots.map((s) => (
                <motion.figure
                  key={s.id}
                  layout
                  className="bg-[#f1ece4] p-3 pb-4 text-[#0a0a0a] shadow-[0_20px_40px_rgba(0,0,0,0.5)]"
                  initial={{ opacity: 0, y: -60, rotate: s.tilt * 3, scale: 1.2 }}
                  animate={{ opacity: 1, y: 0, rotate: s.tilt, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 180, damping: 18 }}
                  data-cursor="予約"
                >
                  <motion.div
                    className="aspect-[3/4]"
                    style={{ background: s.look.bg }}
                    initial={{ filter: "brightness(3) grayscale(1)" }}
                    animate={{ filter: "brightness(1) grayscale(0)" }}
                    transition={{ duration: 2.4, ease: "easeOut" }}
                  />
                  <figcaption className="mt-3 flex items-baseline justify-between font-inter text-[11px] tracking-[0.15em]">
                    <span>LOOK {s.look.n}</span>
                    <span className="opacity-50">{s.time}</span>
                  </figcaption>
                  <p className="mt-1 font-jp text-[13px]">{s.look.name}</p>
                </motion.figure>
              ))}
            </AnimatePresence>
          </div>
        )}
        {shots.length > 0 && (
          <button className="mt-12 border-b border-[#b89b72] pb-1 font-jp text-[15px] text-[#b89b72]" data-cursor="予約">
            撮った{shots.length}ルックで、試着を予約する →
          </button>
        )}
      </section>
    </>
  );
}
