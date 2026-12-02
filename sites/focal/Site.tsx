"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import { SHOTS, focalLength, focalState, focus, fovOf, view } from "./state";
import Film from "./Film";

gsap.registerPlugin(Observer);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

type Slide = {
  eyebrow: string;
  title: string[];
  body: string;
  specs?: [string, string][];
  price?: number;
  nav: string;
};

const SLIDES: Slide[] = [
  {
    eyebrow: "FOCAL OPTICS — TOKYO 1957",
    title: ["ピントが合う、", "その一瞬のために。"],
    body: "東京・板橋で、67年レンズを磨いてきました。スクロールするたびに、ピントが次の被写体へ移ります。",
    nav: "序",
  },
  {
    eyebrow: "FOCAL 24mm F1.4",
    title: ["テーブルの端から、", "端まで。"],
    body: "広い画角と、深い被写界深度。F5.6まで絞れば、手前の駒から奥の本まで、すべてがくっきり写ります。",
    specs: [
      ["最短撮影距離", "0.25m"],
      ["絞り羽根", "11枚"],
      ["重さ", "540g"],
    ],
    price: 168000,
    nav: "24",
  },
  {
    eyebrow: "FOCAL 50mm F1.2",
    title: ["見たままの距離で、", "見たままに。"],
    body: "人の目に近い画角。開放F1.2の薄いピントが、白いポーンだけを浮かび上がらせます。",
    specs: [
      ["最短撮影距離", "0.45m"],
      ["絞り羽根", "11枚"],
      ["重さ", "690g"],
    ],
    price: 198000,
    nav: "50",
  },
  {
    eyebrow: "FOCAL 85mm F1.4",
    title: ["背景は、", "光の粒になる。"],
    body: "ポートレートのための中望遠。奥に吊るした電球が、丸いボケに溶けていきます。",
    specs: [
      ["最短撮影距離", "0.8m"],
      ["絞り羽根", "11枚"],
      ["重さ", "820g"],
    ],
    price: 218000,
    nav: "85",
  },
  {
    eyebrow: "FOCAL 100mm F2.8 MACRO",
    title: ["ガラス玉のなかの、", "もうひとつの世界。"],
    body: "等倍まで寄れるマクロレンズ。ピントの合う厚みは、わずか数ミリです。",
    specs: [
      ["最短撮影距離", "0.3m"],
      ["最大撮影倍率", "等倍"],
      ["重さ", "610g"],
    ],
    price: 148000,
    nav: "100",
  },
  {
    eyebrow: "SCREENING ROOM",
    title: ["好きなところに、", "ピントを。"],
    body: "画面のどこかをクリックすると、そこにピントが合います。絞りと焦点距離を決めたら、シャッターを切ってフィルムに残してください。",
    nav: "試写",
  },
];
const PLAY = SLIDES.length - 1;

// 絞りリングの目盛り
const STOPS = [1.2, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16];

/** 絞り羽根の開口（9角形）。viewBox 100×100 の中心から半径 r、rot 度だけ回す */
const iris = (r: number, rot = 0) =>
  Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2 + (rot * Math.PI) / 180;
    return `${(50 + Math.cos(a) * r).toFixed(3)},${(50 + Math.sin(a) * r).toFixed(3)}`;
  }).join(" ");

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const [fStop, setFStop] = useState(2);
  const [mm, setMm] = useState(35);
  const hud = {
    point: useRef<HTMLDivElement>(null),
    f: useRef<HTMLSpanElement>(null),
    mm: useRef<HTMLSpanElement>(null),
    dist: useRef<HTMLSpanElement>(null),
    scale: useRef<HTMLDivElement>(null),
  };

  // HUD は React を通さず、毎フレーム DOM に直接書く
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const s = focalState.screen;
      if (hud.point.current) {
        hud.point.current.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
        hud.point.current.style.opacity = s.visible ? "1" : "0";
      }
      if (hud.f.current) hud.f.current.textContent = `F${view.f.toFixed(1)}`;
      if (hud.mm.current) hud.mm.current.textContent = `${focalLength(view.fov)}mm`;
      const d = focalState.distance;
      if (hud.dist.current) hud.dist.current.textContent = d > 15 ? "∞" : `${d.toFixed(2)}m`;
      // 距離目盛りは対数（0.3m〜15m以上を∞）
      if (hud.scale.current) hud.scale.current.style.left = `${gsap.utils.clamp(0, 100, (Math.log(Math.max(d, 0.3) / 0.3) / Math.log(15 / 0.3)) * 100)}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const goRef = useRef<(n: number) => void>(() => {});

  const { contextSafe } = useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let index = 0;
      let busy = false;

      gsap.set("[data-slide]", { autoAlpha: 0 });
      gsap.set("[data-slide='0']", { autoAlpha: 1 });
      // 絞りの開口は、半径と回転をトゥイーンして polygon の points を書き換える（mask 内の要素は transform の原点が取れないため）
      const hole = root.current!.querySelector<SVGPolygonElement>("[data-iris]")!;
      const ap = { r: 1, rot: -60 };
      const draw = () => hole.setAttribute("points", iris(ap.r, ap.rot));
      // 最初はレンズキャップを外すように、絞りが開いていく
      gsap.to(ap, {
        r: 74,
        rot: 0,
        duration: 1.8,
        ease: "expo.inOut",
        delay: 0.2,
        onUpdate: draw,
      });
      gsap.from("[data-slide='0'] [data-line]", {
        yPercent: 110,
        stagger: 0.08,
        duration: 1.1,
        ease: "expo.out",
        delay: 1.1,
      });
      gsap.from("[data-hud]", { opacity: 0, duration: 1, delay: 1.4 });

      const go = (next: number) => {
        if (busy || next < 0 || next > PLAY || next === index) return;
        busy = true;
        const from = index;
        index = next;
        setCur(next);
        focalState.play = false;
        const shot = SHOTS[next];
        const out = `[data-slide='${from}']`;
        const into = `[data-slide='${next}']`;
        const dir = next > from ? 1 : -1;

        const tl = gsap.timeline({
          defaults: { ease: "power3.inOut" },
          onComplete: () => {
            busy = false;
            if (next === PLAY) focalState.play = true;
          },
        });
        // 絞りを一段しぼりながら、カメラを動かし、少し遅れてピントを送る
        tl.to(ap, { r: 40, rot: `+=${dir * 24}`, duration: 0.7, onUpdate: draw }, 0)
          .to(ap, { r: 74, duration: 1, ease: "power2.out", onUpdate: draw }, 0.75)
          .to(
            `${out} [data-line]`,
            {
              yPercent: -110 * dir,
              stagger: 0.04,
              duration: 0.55,
              ease: "power3.in",
            },
            0,
          )
          .to(`${out} [data-fade]`, { opacity: 0, y: -12 * dir, duration: 0.4 }, 0)
          .set(out, { autoAlpha: 0 })
          .to(
            view,
            {
              camX: shot.cam[0],
              camY: shot.cam[1],
              camZ: shot.cam[2],
              lookX: shot.look[0],
              lookY: shot.look[1],
              lookZ: shot.look[2],
              fov: shot.fov,
              f: shot.f,
              duration: 1.5,
            },
            0,
          )
          .to(
            focus,
            {
              x: shot.focus[0],
              y: shot.focus[1],
              z: shot.focus[2],
              duration: 1.1,
              ease: "power2.inOut",
            },
            0.45,
          )
          .set(into, { autoAlpha: 1 }, 0.6)
          .fromTo(`${into} [data-line]`, { yPercent: 110 * dir }, { yPercent: 0, stagger: 0.06, duration: 0.9, ease: "expo.out" }, 0.6)
          .fromTo(
            `${into} [data-fade]`,
            { opacity: 0, y: 14 * dir },
            {
              opacity: 1,
              y: 0,
              stagger: 0.06,
              duration: 0.7,
              ease: "power2.out",
            },
            0.8,
          );
        if (reduce) tl.timeScale(4);
        if (next === PLAY) {
          setFStop(shot.f);
          setMm(35);
        }
      };
      goRef.current = go;

      // ホイールもスワイプも、1回で1スライド。ページ自体はスクロールしない
      Observer.create({
        target: window,
        type: "wheel,touch",
        wheelSpeed: -1,
        tolerance: 12,
        preventDefault: true,
        ignore: "[data-ui]",
        onUp: () => go(index + 1),
        onDown: () => go(index - 1),
      });
      const onKey = (e: KeyboardEvent) => {
        if (["ArrowDown", "PageDown", " "].includes(e.key)) (e.preventDefault(), go(index + 1));
        if (["ArrowUp", "PageUp"].includes(e.key)) (e.preventDefault(), go(index - 1));
        if (e.key === "Home") go(0);
        if (e.key === "End") go(PLAY);
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    },
    { scope: root },
  );
  const setAperture = contextSafe((f: number) => {
    setFStop(f);
    gsap.to(view, { f, duration: 0.5, ease: "power2.out", overwrite: "auto" });
  });
  const setZoom = contextSafe((v: number) => {
    setMm(v);
    gsap.to(view, {
      fov: fovOf(v),
      duration: 0.6,
      ease: "power2.out",
      overwrite: "auto",
    });
  });

  useEffect(() => {
    document.body.style.cursor = cur === PLAY ? "crosshair" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [cur]);

  return (
    <MotionConfig reducedMotion="user">
      <Scene />
      <SiteChrome slug="focal" />
      <main ref={root} className="pointer-events-none fixed inset-0 z-1 overflow-hidden font-jp text-[#f3ece2] select-none">
        {/* 絞り羽根。9角形の穴の外側を黒で覆う */}
        <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <defs>
            <mask id="focal-iris">
              <rect width={100} height={100} fill="white" />
              <polygon points={iris(1, -60)} fill="black" data-iris />
            </mask>
          </defs>
          <rect width={100} height={100} fill="#050403" mask="url(#focal-iris)" />
        </svg>

        {/* 文字の下だけ少し暗くして読みやすくする */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_15%_85%,rgba(5,4,3,0.75),transparent_70%)]" />

        {/* ファインダー */}
        <div data-hud>
          <div className="absolute inset-[max(64px,8vh)_max(20px,4vw)] opacity-60">
            {[
              "top-0 left-0 border-t border-l",
              "top-0 right-0 border-t border-r",
              "bottom-0 left-0 border-b border-l",
              "bottom-0 right-0 border-b border-r",
            ].map((c) => (
              <span key={c} className={`absolute size-7 border-[#f3ece2] ${c}`} />
            ))}
          </div>
          <div ref={hud.point} className="absolute top-0 left-0 size-11 transition-opacity duration-300">
            <span className="absolute inset-0 border border-[#7dff9b]" />
            <span className="absolute top-1/2 left-1/2 size-1 -translate-1/2 bg-[#7dff9b]" />
          </div>
          <div className="absolute right-[max(20px,4vw)] bottom-[max(72px,9vh)] flex items-center gap-5 font-mono text-[12px] tracking-[0.12em] text-[#f3ece2]/85 max-md:hidden">
            <span ref={hud.f} />
            <span ref={hud.mm} />
            <span>
              焦点 <span ref={hud.dist} />
            </span>
            <div className="relative h-4 w-[160px] border-b border-white/40">
              {[0, 25, 50, 75, 100].map((x) => (
                <span key={x} className="absolute bottom-0 h-1.5 w-px bg-white/50" style={{ left: `${x}%` }} />
              ))}
              <div ref={hud.scale} className="absolute -bottom-px h-4 w-0.5 bg-[#7dff9b]" />
              <span className="absolute top-5 left-0 text-[9px] opacity-60">0.3m</span>
              <span className="absolute top-5 right-0 text-[9px] opacity-60">∞</span>
            </div>
          </div>
        </div>

        {/* スライドの本文 */}
        {SLIDES.map((s, i) => (
          <section
            key={i}
            data-slide={i}
            className="invisible absolute bottom-[max(110px,15vh)] left-[max(20px,6vw)] w-[min(660px,calc(100vw-40px))]"
            aria-hidden={cur !== i}
          >
            <p className="font-mono text-[11px] tracking-[0.3em] text-[#7dff9b]" data-fade>
              {s.eyebrow}
            </p>
            <h2 className="mt-4 font-mincho text-[clamp(32px,4.6vw,66px)] leading-[1.3] font-semibold">
              {s.title.map((t) => (
                <span key={t} className="block overflow-hidden">
                  <span className="block" data-line>
                    {t}
                  </span>
                </span>
              ))}
            </h2>
            <p className="mt-5 max-w-[440px] text-[14px] leading-[2] opacity-80" data-fade>
              {s.body}
            </p>
            {s.specs && (
              <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-3" data-fade>
                <dl className="flex gap-6">
                  {s.specs.map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-[10px] tracking-[0.15em] opacity-55">{k}</dt>
                      <dd className="mt-1 font-mono text-[15px]">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="font-mono text-[22px]">¥{s.price!.toLocaleString()}</p>
              </div>
            )}
          </section>
        ))}

        {/* 試写室の操作パネル */}
        <AnimatePresence>
          {cur === PLAY && (
            <motion.div
              key="play"
              className="pointer-events-auto absolute right-[max(76px,7vw)] bottom-[max(120px,16vh)] w-[min(340px,calc(100vw-40px))] rounded-[18px] border border-white/15 bg-black/55 p-6 backdrop-blur-[16px] max-md:top-[84px] max-md:bottom-auto"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.9 } }}
              exit={{ opacity: 0, y: 24 }}
              data-ui
            >
              <p className="text-[12px] font-bold tracking-[0.15em] opacity-70">絞り</p>
              <div className="mt-3 flex justify-between">
                {STOPS.map((f) => (
                  <button key={f} onClick={() => setAperture(f)} className="relative px-1 py-1 font-mono text-[12px]" aria-pressed={fStop === f}>
                    {fStop === f && (
                      <motion.span
                        layoutId="focal-stop"
                        className="absolute inset-0 rounded bg-[#7dff9b]"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 32,
                        }}
                      />
                    )}
                    <span className={`relative ${fStop === f ? "text-black" : "opacity-75"}`}>{f}</span>
                  </button>
                ))}
              </div>
              <label className="mt-6 block">
                <span className="flex justify-between text-[12px] font-bold tracking-[0.15em] opacity-70">
                  <span>焦点距離</span>
                  <span className="font-mono">{mm}mm</span>
                </span>
                <input type="range" min={24} max={135} value={mm} onChange={(e) => setZoom(+e.target.value)} className="mt-3 w-full accent-[#7dff9b]" />
              </label>
              <Film />
              <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/15 pt-5">
                <p className="text-[12px] leading-[1.7] opacity-75">
                  4本とも、2泊3日から
                  <br />
                  お試しレンタルできます。
                </p>
                <a href="#" onClick={(e) => e.preventDefault()} className="shrink-0 rounded-full bg-[#f3ece2] px-5 py-2.5 text-[13px] font-bold text-black">
                  ¥3,300〜
                </a>
              </div>
              <p className="mt-4 text-[11px] opacity-45">※ 架空のレンズメーカーです</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* スライドの目次（レンズの焦点距離） */}
        <nav
          className="pointer-events-auto absolute top-1/2 right-[max(14px,2.4vw)] flex -translate-y-1/2 flex-col gap-1 font-mono"
          aria-label="レンズ"
          data-ui
        >
          {SLIDES.map((s, i) => (
            <button key={i} onClick={() => goRef.current(i)} className="group flex items-center justify-end gap-2 py-1.5 text-[11px]" aria-current={cur === i}>
              <span className={`transition-opacity ${cur === i ? "opacity-100" : "opacity-40 group-hover:opacity-80"}`}>{s.nav}</span>
              <motion.span
                className="block h-px bg-[#f3ece2]"
                animate={{
                  width: cur === i ? 28 : 10,
                  opacity: cur === i ? 1 : 0.4,
                }}
              />
            </button>
          ))}
        </nav>

        <AnimatePresence>
          {cur === 0 && (
            <motion.p
              className="absolute bottom-[max(72px,9vh)] left-1/2 -translate-x-1/2 font-mono text-[11px] tracking-[0.25em] opacity-60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6, transition: { delay: 2.2 } }}
              exit={{ opacity: 0 }}
            >
              SCROLL / ↓ で次のレンズへ
            </motion.p>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
