"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp, scrubWords } from "@/lib/anim";
import { ROUTES, profile, ridgeState } from "./state";
import Pedal from "./Pedal";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const BIKES = [
  { name: "GR-1", type: "グラベル", weight: 8.4, price: 398000, body: "舗装路も砂利道も、1台で。40mmの太いタイヤが、林道の凹凸をいなします。", tag: "いちばん人気" },
  { name: "RD-7", type: "ロード", weight: 7.1, price: 468000, body: "峠を速く登るための、軽いカーボンフレーム。長い下りでも安定するディスクブレーキ。", tag: "" },
  { name: "TR-3", type: "ツーリング", weight: 11.2, price: 248000, body: "クロモリのしなやかなフレームに、キャリアを付けて旅に出る。何年でも乗り続けられる1台。", tag: "" },
];

const SIZES = [
  { max: 158, size: "XS", frame: 44 },
  { max: 167, size: "S", frame: 48 },
  { max: 176, size: "M", frame: 52 },
  { max: 185, size: "L", frame: 56 },
  { max: 999, size: "XL", frame: 58 },
];

const FAQ = [
  { q: "試乗はできますか？", a: "全モデル・全サイズの試乗車を、店舗と週末のライドイベントでご用意しています。" },
  { q: "初心者でも峠ルートを走れますか？", a: "月に一度、ガイド付きのグループライドを開催しています。休憩を多めにとり、ゆっくり登ります。" },
  { q: "納車までどれくらいかかりますか？", a: "在庫がある場合は、組み立てと調整で1週間ほどです。" },
  { q: "メンテナンスはどこで受けられますか？", a: "購入から1年間は、点検と調整が無料です。全国の提携店でも受けられます。" },
];

const eyebrow = "font-grotesk text-[12px] font-bold tracking-[0.3em] text-[#ff5a1f]";
const h2 = "mt-3 font-jp text-[clamp(30px,4.4vw,62px)] leading-[1.3] font-black tracking-[-0.01em]";
const panel = "rounded-[20px] border border-[#1d3b2a]/10 bg-[#fbfaf5]/80 backdrop-blur-[12px]";

function ElevationChart({ route, progress }: { route: number; progress: number }) {
  const data = useMemo(() => profile(route, 120), [route]);
  const [hover, setHover] = useState<number | null>(null);
  const maxKm = data[data.length - 1].km;
  const minM = Math.min(...data.map((d) => d.m)) - 50;
  const maxM = Math.max(...data.map((d) => d.m)) + 50;
  const X = (km: number) => (km / maxKm) * 600;
  const Y = (m: number) => 180 - ((m - minM) / (maxM - minM)) * 160;
  const line = data.map((d, i) => `${i ? "L" : "M"}${X(d.km).toFixed(1)} ${Y(d.m).toFixed(1)}`).join(" ");
  const cut = Math.round(progress * (data.length - 1));
  const h = hover ?? cut;
  const d = data[h];

  return (
    <div className="relative">
      <svg
        viewBox="0 0 600 200"
        className="w-full touch-none"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
          const v = Math.max(0, Math.min(data.length - 1, i));
          setHover(v);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`fill-${route}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ff5a1f" stopOpacity="0.35" />
            <stop offset="1" stopColor="#ff5a1f" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`clip-${route}`}>
            <rect width={X(data[cut].km)} height={200} />
          </clipPath>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={600} y1={20 + f * 160} y2={20 + f * 160} className="stroke-[#1d3b2a]/10" strokeDasharray="4 6" />
        ))}
        <path d={`${line} L600 200 L0 200 Z`} className="fill-[#1d3b2a]/6" />
        <path d={line} className="fill-none stroke-[#1d3b2a]/25" strokeWidth={2} />
        <g clipPath={`url(#clip-${route})`}>
          <path d={`${line} L600 200 L0 200 Z`} fill={`url(#fill-${route})`} />
          <path d={line} className="fill-none stroke-[#ff5a1f]" strokeWidth={3} />
        </g>
        <line x1={X(d.km)} x2={X(d.km)} y1={0} y2={200} className="stroke-[#1d3b2a]/40" />
        <circle cx={X(d.km)} cy={Y(d.m)} r={6} className="fill-[#ff5a1f] stroke-white" strokeWidth={2} />
      </svg>
      <div className="mt-2 flex justify-between font-grotesk text-[12px] opacity-60">
        <span>{d.km.toFixed(1)} km</span>
        <span>標高 {d.m} m</span>
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [route, setRoute] = useState(0);
  const [tall, setTall] = useState(170);
  const data = useMemo(() => profile(0, 120), []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.04, duration: 1.1, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });
      scrubWords(q("[data-intro-text]"));

      // 走行セクションで、峠ルートが少しずつ地図の上に描かれていく
      ridgeState.route = 0;
      ridgeState.progress = 0;
      ScrollTrigger.create({
        trigger: "[data-ride]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          ridgeState.progress = self.progress;
          setProgress(self.progress);
        },
        onLeave: () => (ridgeState.progress = 1),
        onLeaveBack: () => (ridgeState.progress = 0),
      });

      fadeUp("[data-routes] > *", q("[data-routes]"), { stagger: 0.1 });
      fadeUp("[data-bike]", q("[data-bikes]"), { stagger: 0.1 });
      fadeUp("[data-size] > *", q("[data-size]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const pickRoute = (i: number) => {
    setRoute(i);
    ridgeState.route = i;
    ridgeState.progress = 0;
    gsap.to(ridgeState, { progress: 1, duration: 2.4, delay: 0.1, ease: "power2.inOut", overwrite: true });
  };

  const idx = Math.round(progress * (data.length - 1));
  const cur = data[idx];
  const next = data[Math.min(data.length - 1, idx + 1)];
  const grade = next.km > cur.km ? ((next.m - cur.m) / ((next.km - cur.km) * 1000)) * 100 : 0;
  const climbed = data.slice(0, idx + 1).reduce((s, p, i, a) => (i && p.m > a[i - 1].m ? s + p.m - a[i - 1].m : s), 0);

  const routeData = useMemo(() => profile(route, 120), [route]);
  const stats = useMemo(() => {
    let gain = 0;
    let maxGrade = 0;
    routeData.forEach((p, i) => {
      if (!i) return;
      const dm = p.m - routeData[i - 1].m;
      if (dm > 0) gain += dm;
      maxGrade = Math.max(maxGrade, (dm / ((p.km - routeData[i - 1].km) * 1000)) * 100);
    });
    return { km: routeData[routeData.length - 1].km, gain, maxGrade, top: Math.max(...routeData.map((p) => p.m)) };
  }, [routeData]);

  const size = SIZES.find((s) => tall <= s.max)!;
  const k = size.frame / 52;

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="ridge" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#1d3b2a]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>RIDGE CYCLES — GRAVEL / ROAD / TOURING</p>
          <h1 className="text-[clamp(44px,7.4vw,124px)] leading-[1.15] font-black tracking-[-0.02em]" data-title data-intro>
            等高線の上を、
            <br />
            走っていく。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] text-[#1d3b2a]/75" data-hero-sub>
            <p>地図で見ると一本の線。走ると、坂と風と景色でいっぱいの一日。RIDGE は、その一日のための自転車をつくっています。</p>
            <Magnetic className="self-start">
              <a href="#routes" className="block rounded-full bg-[#ff5a1f] px-[34px] py-[18px] font-bold text-white shadow-[0_14px_40px_rgba(255,90,31,0.3)]">
                ルートを見る
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[620px] text-[clamp(22px,2.8vw,40px)] leading-[1.9] font-bold" data-intro-text>
            等高線が詰まっているところは、急な坂。広がっているところは、ひと息つける平地。地図を読めるようになると、走る前から道が楽しみになります。
          </p>
        </section>

        <section className="relative h-[380svh]" data-ride>
          <div className="sticky top-0 flex h-svh items-end px-[7vw] pb-[14vh]">
            <div className={`w-[min(100%,420px)] p-7 ${panel}`}>
              <p className={eyebrow}>LIVE — {ROUTES[0].name}</p>
              <div className="mt-5 grid grid-cols-3 gap-4">
                {[
                  { k: "距離", v: cur.km.toFixed(1), u: "km" },
                  { k: "標高", v: cur.m.toLocaleString(), u: "m" },
                  { k: "勾配", v: grade.toFixed(1), u: "%" },
                ].map((s) => (
                  <div key={s.k}>
                    <p className="text-[11px] opacity-60">{s.k}</p>
                    <p className="font-grotesk text-[28px] leading-tight font-bold tabular-nums">
                      {s.v}
                      <small className="ml-0.5 text-[12px] font-normal">{s.u}</small>
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#1d3b2a]/10">
                <div className="h-full rounded-full bg-[#ff5a1f]" style={{ width: `${progress * 100}%` }} />
              </div>
              <p className="mt-3 text-[12px] opacity-60">獲得標高 {Math.round(climbed).toLocaleString()} m · スクロールで進む</p>
            </div>
          </div>
        </section>

        <section id="routes" className="px-[7vw] py-[14vh]">
          <div className={`grid gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1fr_1.3fr] ${panel}`} data-routes>
            <div>
              <p className={eyebrow}>ROUTES</p>
              <h2 className={h2}>今週末のルート</h2>
              <div className="mt-8 flex flex-col gap-2">
                {ROUTES.map((r, i) => (
                  <button
                    key={r.id}
                    onClick={() => pickRoute(i)}
                    className={`relative flex items-center justify-between rounded-2xl px-5 py-4 text-left transition-colors ${route === i ? "text-white" : "hover:bg-[#1d3b2a]/5"}`}
                  >
                    {route === i && <motion.span layoutId="ridge-route" className="absolute inset-0 rounded-2xl bg-[#1d3b2a]" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
                    <span className="relative">
                      <span className="block font-bold">{r.name}</span>
                      <span className="font-grotesk text-[12px] opacity-60">{r.en}</span>
                    </span>
                    <span className={`relative rounded-full px-3 py-1 text-[11px] font-bold ${route === i ? "bg-[#ff5a1f]" : "bg-[#1d3b2a]/8"}`}>{r.level}</span>
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.p key={route} className="mt-6 leading-[1.9] text-[#1d3b2a]/75" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {ROUTES[route].body}
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="flex flex-col justify-center gap-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { k: "距離", v: stats.km.toFixed(1), u: "km" },
                  { k: "獲得標高", v: Math.round(stats.gain).toLocaleString(), u: "m" },
                  { k: "最高地点", v: stats.top.toLocaleString(), u: "m" },
                  { k: "最大勾配", v: stats.maxGrade.toFixed(1), u: "%" },
                ].map((s) => (
                  <div key={s.k} className="border-t-2 border-[#1d3b2a] pt-3">
                    <p className="text-[11px] opacity-60">{s.k}</p>
                    <AnimatePresence mode="popLayout">
                      <motion.p key={s.v} className="font-grotesk text-[26px] font-bold" initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}>
                        {s.v}
                        <small className="ml-0.5 text-[12px] font-normal">{s.u}</small>
                      </motion.p>
                    </AnimatePresence>
                  </div>
                ))}
              </div>
              <ElevationChart route={route} progress={1} />
              <p className="text-[12px] opacity-50">グラフにカーソルを合わせると、その地点の標高がわかります。選んだルートは背景の地図に描かれます。</p>
            </div>
          </div>
        </section>

        <Pedal />

        <section className="px-[7vw] py-[12vh]" data-bikes>
          <p className={eyebrow}>BIKES</p>
          <h2 className={`${h2} mb-12`}>3台のラインナップ</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
            {BIKES.map((b) => (
              <motion.article key={b.name} whileHover={{ y: -8 }} className={`relative flex flex-col gap-3 p-8 ${panel}`} data-bike>
                {b.tag && <span className="absolute -top-3 left-8 rounded-full bg-[#ff5a1f] px-3 py-1 text-[11px] font-bold text-white">{b.tag}</span>}
                <p className="font-grotesk text-[12px] tracking-[0.2em] opacity-60">{b.type}</p>
                <h3 className="font-grotesk text-[40px] leading-none font-bold">{b.name}</h3>
                <p className="text-[14px] leading-[1.9] opacity-75">{b.body}</p>
                <div className="mt-auto flex items-end justify-between border-t border-[#1d3b2a]/10 pt-4">
                  <span className="font-grotesk text-[14px]">{b.weight} kg</span>
                  <span className="font-grotesk text-[24px] font-bold">¥{b.price.toLocaleString()}</span>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto grid max-w-[960px] gap-10 p-[clamp(24px,4vw,48px)] md:grid-cols-2 ${panel}`} data-size>
            <div>
              <p className={eyebrow}>SIZE FINDER</p>
              <h2 className="mt-3 text-[clamp(24px,3vw,36px)] font-black">身長から、サイズを選ぶ</h2>
              <label className="mt-8 flex flex-col gap-3">
                <span className="flex items-end justify-between">
                  <span className="text-[13px] font-bold">身長</span>
                  <span className="font-grotesk text-[40px] leading-none font-bold">
                    {tall}
                    <small className="text-[16px]">cm</small>
                  </span>
                </span>
                <input type="range" min={145} max={200} value={tall} onChange={(e) => setTall(Number(e.target.value))} className="accent-[#ff5a1f]" />
              </label>
              <p className="mt-6 text-[14px] leading-[1.9]">
                おすすめは <strong className="font-grotesk text-[22px] text-[#ff5a1f]">{size.size}</strong> サイズ（フレーム {size.frame}cm）です。
              </p>
            </div>
            <div className="grid place-items-center">
              <svg viewBox="0 0 240 150" className="w-full max-w-[320px]">
                <motion.g animate={{ scale: k }} style={{ originX: "120px", originY: "120px" }} transition={{ type: "spring", stiffness: 200, damping: 20 }}>
                  <circle cx={62} cy={105} r={34} className="fill-none stroke-[#1d3b2a]" strokeWidth={4} />
                  <circle cx={178} cy={105} r={34} className="fill-none stroke-[#1d3b2a]" strokeWidth={4} />
                  <path
                    d="M62 105 L104 105 L92 55 Z M104 105 L160 55 L92 55 M160 55 L178 105 M160 55 L156 42 L170 40"
                    className="fill-none stroke-[#ff5a1f]"
                    strokeWidth={5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <path d="M92 55 L88 42 M78 40 L100 40" className="fill-none stroke-[#1d3b2a]" strokeWidth={5} strokeLinecap="round" />
                </motion.g>
              </svg>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#1d3b2a]/15 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] text-[#1d3b2a]/70"
            iconClass="text-[28px] text-[#ff5a1f]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,84px)] leading-[1.3] font-black">
            次の週末、
            <br />
            どの線を走ろう。
          </h2>
          <Magnetic>
            <a href="#routes" className="block rounded-full bg-[#ff5a1f] px-[40px] py-[20px] font-bold text-white">
              試乗を予約する
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の自転車ブランドです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
