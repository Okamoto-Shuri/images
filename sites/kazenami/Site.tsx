"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, countUp, fadeUp, scrubWords } from "@/lib/anim";
import { TURBINES, kazenamiState, power } from "./state";
import Fan from "./Fan";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STEPS = [
  { n: "01", title: "風を受ける", body: "沖合20kmの海の上は、陸よりも強く安定した風が吹きます。羽の長さは1枚110m。" },
  { n: "02", title: "電気に変える", body: "羽が1分に8回まわると、発電機が回り、1基で約1万世帯ぶんの電気をつくります。" },
  { n: "03", title: "家まで届ける", body: "海底ケーブルで陸へ送り、いつもの電線を通って、あなたの家のコンセントへ。" },
];

// 1世帯の1日の平均使用量（kWh）と、電力量あたりの CO2（kg / kWh）
const HOME_KWH_DAY = 10;
const CO2_PER_KWH = 0.45;
// 一般的な単価と、風波でんきの単価（円 / kWh）
const RATE_NOW = 31;
const RATE_KAZE = 29.5;

const FAQ = [
  { q: "風が吹かない日は停電しませんか？", a: "送電網全体で電気を融通しているため、風が弱い日も停電することはありません。足りない分は他の再エネ電源で補います。" },
  { q: "切り替えに工事は必要ですか？", a: "工事や立ち会いは不要です。スマートメーターが未設置の場合も、電力会社が無料で交換します。" },
  { q: "解約金はかかりますか？", a: "いつ解約しても、解約金はかかりません。" },
  { q: "鳥や海の生き物への影響は？", a: "建設前に3年間の環境調査を行い、渡り鳥のルートを避けて配置しています。基礎の周りは魚礁として、魚が集まる場所になっています。" },
];

const eyebrow = "font-grotesk text-[12px] font-bold tracking-[0.3em] text-[#1f9f7a]";
const h2 = "mt-3 font-jp text-[clamp(30px,4.2vw,58px)] leading-[1.35] font-black";
const panel = "rounded-[24px] border border-white/60 bg-white/70 backdrop-blur-[14px] shadow-[0_20px_60px_rgba(11,59,92,0.08)]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [wind, setWind] = useState(kazenamiState.wind);
  const [kwh, setKwh] = useState<number | null>(null);
  const [bill, setBill] = useState(9000);
  const [people, setPeople] = useState(2);

  // 今日の0時からの発電量を、ブラウザの時計と風速からライブで積み上げる
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    let total = ((Date.now() - midnight) / 3600000) * TURBINES * 7.2 * 1000;
    let last = performance.now();
    setKwh(total);
    const id = window.setInterval(() => {
      const t = performance.now();
      total += ((t - last) / 3600000) * TURBINES * power(kazenamiState.wind) * 1000;
      last = t;
      setKwh(total);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.2, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });
      scrubWords(q("[data-intro-text]"));
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((el) => {
        gsap.from(el, { opacity: 0, x: -60, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 80%" } });
      });
      fadeUp("[data-wind] > *", q("[data-wind]"), { stagger: 0.1 });
      fadeUp("[data-sim] > *", q("[data-sim]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      countUp(root.current!);
    },
    { scope: root }
  );

  const changeWind = (v: number) => {
    setWind(v);
    kazenamiState.wind = v;
  };

  const out = power(wind);
  const farmMW = out * TURBINES;
  const homes = Math.round((farmMW * 1000 * 24) / HOME_KWH_DAY);
  const monthKwh = bill / RATE_NOW;
  const kazeBill = Math.round(monthKwh * RATE_KAZE);
  const save = (bill - kazeBill) * 12;
  const co2 = Math.round(monthKwh * 12 * CO2_PER_KWH);
  const trees = Math.round(co2 / 8.8);

  // 出力曲線（0〜25m/s）
  const curve = Array.from({ length: 101 }, (_, i) => {
    const v = (i / 100) * 26;
    return `${i ? "L" : "M"}${(v / 26) * 300} ${140 - (power(v) / 12) * 120}`;
  }).join(" ");

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="kazenami" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#0b3b5c]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>KAZENAMI ENERGY — OFFSHORE WIND</p>
          <h1 className="text-[clamp(44px,7.4vw,124px)] leading-[1.2] font-black tracking-[-0.02em]" data-title data-intro>
            海の風を、
            <br />
            家の明かりに。
          </h1>
          <div className="flex max-w-[460px] flex-col gap-6" data-hero-sub>
            <div className={`p-5 ${panel}`}>
              <p className="flex items-center gap-2 text-[12px] font-bold">
                <span className="size-2 animate-pulse rounded-full bg-[#3fd1a0]" />
                今日これまでの発電量
              </p>
              <p className="mt-1 font-grotesk text-[clamp(32px,3.6vw,44px)] font-bold tabular-nums">
                {kwh === null ? "—" : Math.floor(kwh).toLocaleString()}
                <small className="ml-1 text-[14px]">kWh</small>
              </p>
            </div>
            <Magnetic className="self-start">
              <a href="#sim" className="block rounded-full bg-[#0b3b5c] px-[34px] py-[18px] font-bold text-white">
                電気代を試算する
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[640px] text-[clamp(22px,2.8vw,40px)] leading-[1.9] font-bold" data-intro-text>
            日本は、四方を海に囲まれた国です。沖に吹く風を集めれば、燃やすものがなくても、電気はつくれる。私たちは、その風を届ける会社です。
          </p>
        </section>

        <section className="px-[7vw] py-[10vh]">
          <p className={eyebrow}>HOW IT WORKS</p>
          <div className="mt-8 flex max-w-[560px] flex-col gap-4">
            {STEPS.map((s) => (
              <div key={s.n} className={`flex gap-6 p-7 ${panel}`} data-step>
                <span className="font-grotesk text-[40px] leading-none font-bold text-[#3fd1a0]">{s.n}</span>
                <div>
                  <h3 className="text-[22px] font-black">{s.title}</h3>
                  <p className="mt-2 text-[14px] leading-[1.9] opacity-75">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`grid max-w-[1000px] gap-10 p-[clamp(22px,4vw,48px)] md:grid-cols-2 ${panel}`} data-wind>
            <div>
              <p className={eyebrow}>WIND SPEED</p>
              <h2 className={h2}>
                風が強いと、
                <br />
                どうなる？
              </h2>
              <label className="mt-8 flex flex-col gap-3">
                <span className="flex items-end justify-between">
                  <span className="text-[13px] font-bold">風速</span>
                  <span className="font-grotesk text-[44px] leading-none font-bold">
                    {wind}
                    <small className="text-[16px]"> m/s</small>
                  </span>
                </span>
                <input type="range" min={0} max={28} value={wind} onChange={(e) => changeWind(Number(e.target.value))} className="accent-[#1f9f7a]" />
              </label>
              <AnimatePresence mode="wait">
                <motion.p
                  key={wind < 3 ? "calm" : wind >= 25 ? "storm" : wind >= 12 ? "rated" : "ok"}
                  className="mt-5 rounded-2xl bg-[#eaf3f6] p-4 text-[14px] leading-[1.8]"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  {wind < 3
                    ? "風が弱すぎて、羽はほとんど回りません。"
                    : wind >= 25
                      ? "嵐です。安全のため羽を風に対して寝かせ、回転を止めています。"
                      : wind >= 12
                        ? "定格出力に達しました。これ以上強くなっても、出力は一定に保たれます。"
                        : "風が強くなるほど、出力は風速の3乗で増えていきます。"}
                </motion.p>
              </AnimatePresence>
              <p className="mt-4 text-[12px] opacity-55">※ 背景の風車の回転と、波の高さが変わります</p>
            </div>
            <div className="flex flex-col justify-center gap-5">
              <svg viewBox="-10 0 320 160" className="w-full">
                <line x1={0} x2={300} y1={140} y2={140} className="stroke-[#0b3b5c]/20" />
                <path d={curve} className="fill-none stroke-[#0b3b5c]" strokeWidth={2.5} />
                <motion.circle r={7} className="fill-[#3fd1a0] stroke-white" strokeWidth={2} animate={{ cx: (Math.min(wind, 26) / 26) * 300, cy: 140 - (out / 12) * 120 }} initial={false} />
                <text x={0} y={156} className="fill-[#0b3b5c]/50 text-[10px]">
                  0
                </text>
                <text x={300} y={156} textAnchor="end" className="fill-[#0b3b5c]/50 text-[10px]">
                  26 m/s
                </text>
              </svg>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[12px] opacity-60">1基の出力</p>
                  <p className="font-grotesk text-[28px] font-bold tabular-nums">
                    {out.toFixed(1)}
                    <small className="text-[13px]"> MW</small>
                  </p>
                </div>
                <div>
                  <p className="text-[12px] opacity-60">{TURBINES}基で まかなえる世帯</p>
                  <p className="font-grotesk text-[28px] font-bold tabular-nums">
                    {homes.toLocaleString()}
                    <small className="text-[13px]"> 世帯</small>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Fan />

        <section id="sim" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto grid max-w-[1000px] gap-10 p-[clamp(22px,4vw,48px)] md:grid-cols-[1fr_1.1fr] ${panel}`} data-sim>
            <div className="flex flex-col gap-6">
              <div>
                <p className={eyebrow}>SIMULATOR</p>
                <h2 className={h2}>
                  切り替えると、
                  <br />
                  どれくらい？
                </h2>
              </div>
              <label className="flex flex-col gap-3">
                <span className="flex justify-between text-[13px] font-bold">
                  いまの電気代（月）
                  <span className="font-grotesk text-[18px]">¥{bill.toLocaleString()}</span>
                </span>
                <input type="range" min={3000} max={30000} step={500} value={bill} onChange={(e) => setBill(Number(e.target.value))} className="accent-[#1f9f7a]" />
              </label>
              <div>
                <p className="text-[13px] font-bold">世帯の人数</p>
                <div className="mt-3 flex gap-2">
                  {[1, 2, 3, 4].map((n) => (
                    <button key={n} onClick={() => (setPeople(n), setBill([5000, 9000, 12000, 14500][n - 1]))} className={`relative rounded-full px-5 py-2 text-[14px] ${people === n ? "text-white" : "bg-[#0b3b5c]/6"}`}>
                      {people === n && <motion.span layoutId="kaze-people" className="absolute inset-0 rounded-full bg-[#0b3b5c]" />}
                      <span className="relative">{n === 4 ? "4人〜" : `${n}人`}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-5 rounded-[18px] bg-[#0b3b5c] p-7 text-white">
              {[
                { k: "いまの電力会社", v: bill, c: "bg-white/35" },
                { k: "風波でんき", v: kazeBill, c: "bg-[#3fd1a0]" },
              ].map((b) => (
                <div key={b.k}>
                  <p className="flex justify-between text-[13px]">
                    <span className="opacity-75">{b.k}</span>
                    <span className="font-grotesk">¥{b.v.toLocaleString()} / 月</span>
                  </p>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
                    <motion.div className={`h-full rounded-full ${b.c}`} animate={{ width: `${(b.v / 30000) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                  </div>
                </div>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-4 border-t border-white/15 pt-5">
                <div>
                  <p className="text-[12px] opacity-65">年間の節約</p>
                  <p className="font-grotesk text-[30px] font-bold text-[#3fd1a0]">¥{save.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[12px] opacity-65">減らせる CO2 / 年</p>
                  <p className="font-grotesk text-[30px] font-bold">
                    {co2.toLocaleString()}
                    <small className="text-[13px]"> kg</small>
                  </p>
                </div>
              </div>
              <p className="text-[12px] leading-[1.8] opacity-65">杉の木 約{trees}本が1年に吸収する量です。※ 単価は概算です</p>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[10vh]">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-5">
            {[
              { to: TURBINES, unit: "基", k: "稼働中の洋上風車" },
              { to: 576, unit: "MW", k: "ウィンドファームの定格出力" },
              { to: 128000, unit: "世帯", k: "でんきを届けている家庭" },
              { to: 100, unit: "%", k: "再生可能エネルギー由来" },
            ].map((s) => (
              <div key={s.k} className={`p-7 ${panel}`}>
                <p className="font-grotesk text-[clamp(34px,3.6vw,48px)] leading-none font-bold">
                  <span data-to={s.to}>0</span>
                  <small className="ml-1 text-[15px]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-65">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <div className={`p-[clamp(24px,4vw,48px)] ${panel}`}>
            <p className={eyebrow}>FAQ</p>
            <h2 className={`${h2} mb-8`}>よくあるご質問</h2>
            <Accordion
              items={FAQ}
              dataAttr="data-faq"
              itemClass="border-t border-[#0b3b5c]/15 last:border-b"
              buttonClass="py-6 text-[17px] font-bold"
              bodyClass="pb-7 leading-[1.9] opacity-75"
              iconClass="text-[28px] text-[#1f9f7a]"
            />
          </div>
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,84px)] leading-[1.3] font-black">
            スイッチを入れると、
            <br />
            海の風が灯る。
          </h2>
          <Magnetic>
            <a href="#sim" className="block rounded-full bg-[#3fd1a0] px-[40px] py-[20px] font-bold text-[#0b3b5c]">
              風波でんきに切り替える
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-60">※ 架空の電力会社です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
