"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { SplitText } from "gsap/SplitText";
import { countUp, fadeUp, scrubWords } from "@/lib/anim";
import Roaster from "./Roaster";
import { resetKohiState } from "./state";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STEPS = [
  { t: "収穫", en: "Harvest", body: "エチオピア、コロンビア、グアテマラの契約農園で、完熟したチェリーだけを手摘みします。" },
  { t: "精製", en: "Process", body: "ナチュラル、ウォッシュト。豆ごとに最適な方法で、甘みを最大限に引き出します。" },
  { t: "焙煎", en: "Roast", body: "1972年製の直火式焙煎機で、毎朝少量ずつ。音と香りで火を止めます。" },
  { t: "抽出", en: "Brew", body: "注文を受けてから挽き、一杯ずつハンドドリップで淹れます。" },
];

const BEANS = [
  { name: "エチオピア ゲイシャ", farm: "グジ地区・標高2,100m", roast: "浅煎り", price: "¥2,800", note: "白い花と桃のような香り。冷めても甘い。", color: "#b07a4a" },
  { name: "コロンビア ウィラ", farm: "ウィラ県・小農家組合", roast: "中煎り", price: "¥1,900", note: "ミルクチョコとオレンジ。毎日飲みたい味。", color: "#6b3f1f" },
  { name: "京都ブレンド", farm: "3か国の豆を配合", roast: "深煎り", price: "¥1,600", note: "創業以来の定番。和菓子にもよく合います。", color: "#2a160b" },
];

const BREW = [
  { k: "15", u: "g", l: "豆の量（中挽き）" },
  { k: "92", u: "℃", l: "お湯の温度" },
  { k: "240", u: "mL", l: "お湯の量" },
  { k: "3", u: "分", l: "抽出時間" },
];

const OFFICE = [
  { size: "10名まで", kg: "1kg / 月", price: "¥6,800" },
  { size: "30名まで", kg: "3kg / 月", price: "¥18,000" },
  { size: "100名まで", kg: "10kg / 月", price: "¥54,000" },
];

const eyebrow = "text-[13px] font-bold tracking-[0.3em] text-[#c68b59]";
const h2 = "mt-4 text-[clamp(30px,4vw,56px)] leading-[1.4] font-bold";
const panel = "border border-[rgba(198,139,89,0.3)] bg-[rgba(27,18,12,0.85)] backdrop-blur-[8px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [office, setOffice] = useState(1);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      // イタリック体の端が切れないよう、マスクを使わずにぼかしから浮かび上がらせる
      const split = SplitText.create("[data-title]", { type: "chars" });
      gsap.set("[data-title]", { visibility: "visible" });
      gsap.from(split.chars, { y: 80, opacity: 0, filter: "blur(12px)", stagger: 0.1, duration: 1.8, delay: 0.3, ease: "expo.out" });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.15, delay: 1 });

      // 速度の異なるレイヤーでパララックス
      gsap.utils.toArray<HTMLElement>("[data-speed]").forEach((el) => {
        const sp = parseFloat(el.dataset.speed!);
        gsap.to(el, { yPercent: -100 * sp, ease: "none", scrollTrigger: { trigger: "[data-origin]", start: "top bottom", end: "bottom top", scrub: true } });
      });
      scrubWords(q("[data-origin-text]"));

      // SVG のパスをスクロールに合わせて描く
      const path = q("[data-path]") as SVGPathElement;
      const len = path.getTotalLength();
      gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: "none",
        scrollTrigger: { trigger: "[data-process]", start: "top 60%", end: "bottom 70%", scrub: true },
      });
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((el) => {
        gsap.from(el, { opacity: 0, y: 50, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 75%" } });
      });

      gsap.utils.toArray<HTMLElement>("[data-bean]").forEach((el, i) => {
        gsap.from(el, { y: 80, rotate: i % 2 ? 3 : -3, opacity: 0, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 85%" } });
      });
      countUp(q("[data-brew]"));
      fadeUp("[data-brew-item]", q("[data-brew]"), { stagger: 0.1 });
      fadeUp("[data-office-box]", q("[data-office]"));
      fadeUp("[data-visit-col]", q("[data-visit]"));
      return resetKohiState;
    },
    { scope: root }
  );


  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="kohi" />
      <main ref={root} className="relative z-1 font-jp text-[#f3e3cf]">
        <section className="flex h-svh flex-col items-center justify-center gap-4 text-center">
          <p className={eyebrow}>京都のスペシャルティコーヒー焙煎所</p>
          <h1 className="font-serif text-[clamp(100px,22vw,380px)] leading-[0.9] font-normal italic" data-title data-intro>
            Kōhī
          </h1>
          <div className="text-[18px] tracking-[0.2em]" data-hero-sub>
            <p>一粒の豆に、半世紀の火。</p>
            <p className="mt-2 text-[15px] text-[#c68b59]">1972年創業</p>
          </div>
        </section>

        <section className="relative grid min-h-[160svh] place-items-center overflow-hidden" data-origin>
          <span className="absolute top-[30%] -left-[2vw] text-[clamp(120px,26vw,460px)] leading-none font-black text-[rgba(198,139,89,0.15)]" data-speed="0.6">
            原点
          </span>
          <div className="relative mx-[6vw] max-w-[720px] border border-[rgba(198,139,89,0.3)] bg-[rgba(27,18,12,0.75)] p-12 backdrop-blur-[10px]" data-speed="0.2">
            <p className="text-[clamp(22px,2.8vw,40px)] leading-[1.8] font-medium" data-origin-text>
              京都の路地裏、祖父が始めた小さな焙煎所。 その日焼いた豆は、その日のうちに。 半世紀変わらない約束を、今日も守っています。
            </p>
          </div>
          <span
            className="absolute right-[10vw] bottom-[10%] grid size-[140px] [transform:rotate(-12deg)] place-items-center rounded-full border-2 border-[#c68b59] text-[64px] font-black text-[#c68b59]"
            data-speed="-0.3"
          >
            焙
          </span>
        </section>

        <section className="relative flex flex-col gap-[18vh] px-[6vw] py-[10vh]" data-process>
          <svg
            className="absolute top-0 left-1/2 h-full w-[min(400px,60vw)] -translate-x-1/2 overflow-visible"
            viewBox="0 0 400 1600"
            preserveAspectRatio="none"
            aria-hidden
          >
            <path
              className="fill-none stroke-[#c68b59] stroke-3 [vector-effect:non-scaling-stroke]"
              data-path
              d="M200 0 C 380 200, 20 400, 200 600 S 380 1000, 200 1200 S 20 1500, 200 1600"
            />
          </svg>
          {STEPS.map((st, i) => (
            <div key={st.t} className={`relative max-w-[380px] p-8 ${panel} ${i % 2 ? "self-end" : ""}`} data-step>
              <span className="font-serif text-[48px] text-[#c68b59] italic">0{i + 1}</span>
              <h3 className="mt-2 mb-4 text-[36px] font-bold">
                {st.t} <small className="ml-2 font-serif text-[15px] font-normal text-[#c68b59] italic">{st.en}</small>
              </h3>
              <p className="leading-[1.9] opacity-85">{st.body}</p>
            </div>
          ))}
        </section>

        <Roaster beans={BEANS} />

        <section className="px-[6vw] py-[14vh]">
          <p className={eyebrow}>今月の豆</p>
          <h2 className={`${h2} mb-12`}>焙煎したての3種類。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-6">
            {BEANS.map((b) => (
              <motion.article key={b.name} className={`flex flex-col gap-4 p-8 ${panel}`} whileHover={{ y: -8 }} data-bean>
                <div className="flex items-center justify-between">
                  <span className="rounded-full border border-[#c68b59] px-3 py-1 text-[12px] text-[#c68b59]">{b.roast}</span>
                  <span className="size-6 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] shadow-[inset_-3px_-3px_0_rgba(0,0,0,0.4)]" style={{ background: b.color }} />
                </div>
                <h3 className="text-[24px] font-bold">{b.name}</h3>
                <p className="text-[13px] opacity-60">{b.farm}</p>
                <p className="leading-[1.9] opacity-85">{b.note}</p>
                <p className="mt-auto flex items-baseline justify-between border-t border-[rgba(198,139,89,0.3)] pt-4">
                  <strong className="font-grotesk text-[24px]">{b.price}</strong>
                  <span className="text-[13px] opacity-60">200g（税込）</span>
                </p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="px-[6vw] py-[14vh]" data-brew>
          <p className={eyebrow}>おうちでの淹れ方</p>
          <h2 className={`${h2} mb-12`}>店と同じ一杯を、デスクでも。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-6">
            {BREW.map((b) => (
              <div key={b.l} className="border-l-2 border-[#c68b59] pl-6" data-brew-item>
                <strong className="font-serif text-[clamp(56px,6vw,96px)] leading-none font-normal text-[#c68b59] italic">
                  <span data-to={b.k}>0</span>
                  <small className="ml-1 font-jp text-[0.35em] text-[#f3e3cf] not-italic">{b.u}</small>
                </strong>
                <p className="mt-3 text-[14px] opacity-75">{b.l}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 max-w-[640px] leading-[1.9] opacity-75">最初に少量のお湯を注いで30秒蒸らすのがコツ。粉がふくらむのは、豆が新鮮な証拠です。</p>
        </section>

        <section className="px-[6vw] py-[14vh]" data-office>
          <p className={eyebrow}>法人のお客様へ</p>
          <h2 className={`${h2} mb-4`}>オフィスに、焙煎所の香りを。</h2>
          <p className="mb-10 max-w-[640px] leading-[1.9] opacity-75">毎月焼きたての豆をお届けし、コーヒーマシンの無償貸し出しと、年に一度のバリスタ出張講座もついてきます。</p>
          <div className={`grid gap-8 p-9 md:grid-cols-[1fr_auto] md:items-center ${panel}`} data-office-box>
            <div>
              <p className="mb-4 text-[14px] opacity-70">従業員数</p>
              <div className="flex flex-wrap gap-2">
                {OFFICE.map((o, i) => (
                  <button
                    key={o.size}
                    onClick={() => setOffice(i)}
                    className={`rounded-full border px-5 py-2.5 text-[14px] transition-colors ${office === i ? "border-[#c68b59] bg-[#c68b59] text-[#1b120c]" : "border-[rgba(198,139,89,0.4)]"}`}
                  >
                    {o.size}
                  </button>
                ))}
              </div>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={office} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
                <p className="text-[14px] opacity-70">{OFFICE[office].kg}</p>
                <p className="font-grotesk text-[clamp(40px,4.4vw,64px)] leading-none font-bold text-[#c68b59]">{OFFICE[office].price}</p>
                <p className="mt-1 text-[12px] opacity-60">月額（税別・送料無料）</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <section
          className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-12 border-t border-[rgba(198,139,89,0.3)] bg-[rgba(27,18,12,0.7)] px-[6vw] pt-[14vh] pb-[20vh] [&_p]:leading-loose"
          data-visit
        >
          <div data-visit-col>
            <p className={eyebrow}>店舗情報</p>
            <h2 className="mt-4 text-[26px] font-bold">京都市中京区 珈琲町 12</h2>
            <p className="mt-2 text-[14px] opacity-70">地下鉄「烏丸御池駅」から徒歩5分</p>
          </div>
          <div data-visit-col>
            <p>営業時間 8:00 — 18:00</p>
            <p>定休日 水曜日</p>
            <p className="text-[14px] opacity-70">カウンター8席・テイクアウト可</p>
          </div>
          <div data-visit-col>
            <Magnetic>
              <button className="rounded-full bg-[#c68b59] px-[34px] py-[18px] font-bold text-[#1b120c]">オンラインで豆を買う</button>
            </Magnetic>
            <p className="mt-6 text-[12px] opacity-50">※ 架空の店舗です</p>
          </div>
        </section>
      </main>
    </SmoothScroll>
  );
}
