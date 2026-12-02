"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import Card from "./Card";
import Spectrum from "./Spectrum";
import { prismState, resetPrismState } from "./state";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const FEATURES = [
  ["自動振り分け", "給料日に、決めた割合で口座を自動で分けます。"],
  ["手数料ゼロ", "国内外の送金・両替の手数料が無料。"],
  ["積立投資", "100円から、世界中のインデックスに。"],
  ["家計の見える化", "すべての支出をリアルタイムでカテゴリ分け。"],
  ["バーチャルカード", "サブスクごとにカード番号を発行。"],
  ["生体認証", "顔と指紋で、すべての操作を保護。"],
];

const SAFETY = [
  { t: "預金保険制度の対象", b: "円預金は、1金融機関あたり元本1,000万円とその利息まで保護されます。" },
  { t: "分別管理", b: "お預かりした証券・資金は、会社の資産とは分けて信託銀行で管理しています。" },
  { t: "24時間の不正検知", b: "いつもと違う取引をAIが検知し、すぐにカードを一時停止します。" },
];

const STEPS = [
  { t: "アプリをダウンロード", b: "iPhone・Android に対応。メールアドレスだけで登録できます。" },
  { t: "本人確認", b: "マイナンバーカードをスマートフォンにかざすだけ。書類の郵送は不要です。" },
  { t: "給与口座を設定", b: "勤務先の給与振込先を変更すれば、翌月から自動振り分けが始まります。" },
];

const FAQ = [
  { q: "口座の維持手数料はかかりますか？", a: "かかりません。残高や取引回数にかかわらず、口座の開設・維持は無料です。" },
  { q: "新NISAに対応していますか？", a: "はい。つみたて投資枠・成長投資枠の両方に対応しており、自動振り分けの「投資」口座と連動できます。" },
  { q: "副業の収入も振り分けられますか？", a: "入金元ごとに振り分けルールを設定できます。副業分だけ税金用の口座に取り分けておく、といった使い方が人気です。" },
  { q: "会社にばれずに使えますか？", a: "給与口座として使う場合は勤務先への届け出が必要ですが、それ以外の使い方なら勤務先に通知されることはありません。" },
];

const eyebrow = "font-jp text-[13px] font-bold tracking-[0.2em] text-[#7cf5c4]";
const h2 = "mt-4 font-jp text-[clamp(30px,4vw,60px)] leading-[1.35] font-bold";
const primary = "rounded-full bg-[#e8e8f0] px-[34px] py-[18px] font-jp font-bold text-[#06070b]";
const panel = "border border-[rgba(232,232,240,0.08)] bg-[rgba(20,22,30,0.7)] backdrop-blur-[10px]";
const small = "mt-4 font-jp text-[12px] opacity-50";
const yen = (n: number) => `¥${Math.round(n).toLocaleString("ja-JP")}`;

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [monthly, setMonthly] = useState(30000);
  const [years, setYears] = useState(20);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      charsIn("[data-title]", { stagger: 0.04, duration: 1.2, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.9 });

      const line = q("[data-line]") as SVGPathElement;
      const len = line.getTotalLength();
      gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
      const tl = gsap.timeline({ scrollTrigger: { trigger: "[data-chart-sec]", start: "top 65%", end: "bottom 60%", scrub: 1 } });
      tl.to(line, { strokeDashoffset: 0, ease: "none" }).from("[data-area]", { opacity: 0, ease: "none" }, 0.3).from("[data-dot-end]", { scale: 0, transformOrigin: "center", ease: "back.out(3)" }, 0.9);

      countUp(root.current!);
      fadeUp("[data-feature]", q("[data-features]"), { stagger: 0.06 });
      fadeUp("[data-sim-box]", q("[data-sim]"));
      fadeUp("[data-safe]", q("[data-safety]"), { stagger: 0.1 });
      fadeUp("[data-step]", q("[data-steps]"), { stagger: 0.15 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });

      ScrollTrigger.create({
        trigger: "[data-spectrum]",
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const p = self.progress;
          prismState.spectrum = gsap.utils.clamp(0, 1, Math.min((p - 0.12) / 0.16, (0.88 - p) / 0.16));
        },
        onLeave: () => (prismState.spectrum = 0),
        onLeaveBack: () => (prismState.spectrum = 0),
      });
      gsap.from("[data-spectrum-panel]", { y: 60, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: "[data-spectrum]", start: "top 30%" } });
      return resetPrismState;
    },
    { scope: root }
  );

  // 年利 4% の月複利で積み立てた場合のざっくり試算
  const r = 0.04 / 12;
  const n = years * 12;
  const principal = monthly * n;
  const total = monthly * ((Math.pow(1 + r, n) - 1) / r);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="prism" />
      <main ref={root} className="relative z-1 font-jp text-[#e8e8f0]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className="font-grotesk text-[12px] tracking-[0.3em] text-[#7cf5c4]">PRISM FINANCE</p>
          <h1 className="text-[clamp(46px,7.4vw,140px)] leading-[1.2] font-bold tracking-[-0.03em]" data-title data-intro>
            光を分けるように、
            <br />
            お金を分ける。
          </h1>
          <div className="flex max-w-[520px] flex-col gap-8 leading-[1.9]" data-hero-sub>
            <p>給料が入った瞬間に、生活費・貯蓄・投資へ自動で振り分ける。考えなくても、お金が整っていく銀行です。</p>
            <Magnetic>
              <button className={primary}>口座を開設する</button>
            </Magnetic>
          </div>
        </section>

        <section className="grid min-h-svh grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] items-center gap-[4vw] px-[7vw] py-[10vh]">
          <div>
            <p className={eyebrow}>カード</p>
            <h2 className={`${h2} break-keep`}>見る角度で、色が変わる。</h2>
            <p className="mt-4 leading-[1.9] opacity-70">ホログラム加工のメタルカード。カードの上でマウスを動かしてみてください。国内外どこでも、ポイント還元率は1.5%です。</p>
          </div>
          <Card />
        </section>

        <section className="bg-[rgba(6,7,11,0.7)] px-[7vw] py-[14vh] backdrop-blur-[8px]" data-chart-sec>
          <div>
            <p className={eyebrow}>運用実績</p>
            <h2 className="font-grotesk text-[clamp(64px,11vw,200px)] leading-none font-bold tracking-[-0.05em] text-[#7cf5c4] tabular-nums">
              +<span data-to="184">0</span>%
            </h2>
            <p className="opacity-70">ユーザー平均の5年間の資産成長率*</p>
          </div>
          <svg className="mt-16 h-80 w-full" viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="prism-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#7cf5c4" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#7cf5c4" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[60, 120, 180, 240].map((y) => (
              <line key={y} x1="0" x2="800" y1={y} y2={y} className="stroke-[rgba(232,232,240,0.1)]" />
            ))}
            <path data-area d="M0 270 L80 250 L160 258 L240 220 L320 230 L400 180 L480 190 L560 130 L640 110 L720 70 L800 40 L800 300 L0 300 Z" fill="url(#prism-area)" />
            <path
              className="fill-none stroke-[#7cf5c4] stroke-3 [vector-effect:non-scaling-stroke]"
              data-line
              d="M0 270 L80 250 L160 258 L240 220 L320 230 L400 180 L480 190 L560 130 L640 110 L720 70 L800 40"
            />
            <circle className="fill-[#7cf5c4]" data-dot-end cx="800" cy="40" r="7" />
          </svg>
          <p className={small}>* 架空のデータです。過去の実績は将来の成果を保証するものではありません。</p>
        </section>

        {/* 分光：プリズムが正面を向き、給料の光が4色に分かれる */}
        <section className="relative h-[240svh]" data-spectrum>
          <div className="pointer-events-none sticky top-0 flex h-svh items-end px-[7vw] pb-[10vh]">
            <Spectrum />
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-sim>
          <p className={eyebrow}>積立シミュレーション</p>
          <h2 className={`${h2} mb-10`}>毎月の少しが、どこまで育つ？</h2>
          <div className={`grid gap-10 rounded-[22px] p-9 md:grid-cols-2 ${panel}`} data-sim-box>
            <div className="flex flex-col gap-8">
              <label className="flex flex-col gap-3">
                <span className="flex justify-between text-[14px]">
                  <span className="opacity-70">毎月の積立額</span>
                  <span className="font-grotesk">{yen(monthly)}</span>
                </span>
                <input type="range" min={5000} max={100000} step={5000} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="accent-[#7cf5c4]" />
              </label>
              <label className="flex flex-col gap-3">
                <span className="flex justify-between text-[14px]">
                  <span className="opacity-70">積立期間</span>
                  <span>{years}年</span>
                </span>
                <input type="range" min={5} max={40} value={years} onChange={(e) => setYears(Number(e.target.value))} className="accent-[#7cf5c4]" />
              </label>
              <p className="text-[12px] leading-[1.8] opacity-50">年利4%で運用できた場合の試算です。税金・手数料は考慮していません。</p>
            </div>
            <div className="flex flex-col justify-center gap-5">
              <div>
                <p className="text-[14px] opacity-70">{years}年後の資産（目安）</p>
                <p className="font-grotesk text-[clamp(44px,5.4vw,80px)] leading-none font-bold text-[#7cf5c4] tabular-nums">{yen(total)}</p>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-[rgba(232,232,240,0.1)]">
                <motion.i className="block bg-[#4dc9ff]" animate={{ width: `${(principal / total) * 100}%` }} />
                <motion.i className="block bg-[#7cf5c4]" animate={{ width: `${(1 - principal / total) * 100}%` }} />
              </div>
              <ul className="flex flex-wrap gap-6 text-[13px]">
                <li className="flex items-center gap-2">
                  <i className="size-3 rounded-[3px] bg-[#4dc9ff]" />
                  積み立てた元本 {yen(principal)}
                </li>
                <li className="flex items-center gap-2">
                  <i className="size-3 rounded-[3px] bg-[#7cf5c4]" />
                  運用で増えた分 {yen(total - principal)}
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[10vh]" data-features>
          <p className={eyebrow}>機能</p>
          <h2 className={`${h2} mb-10`}>銀行を、アプリひとつに。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-px">
            {FEATURES.map(([t, b], i) => (
              <div key={t} className={`p-9 ${panel}`} data-feature>
                <span
                  className="mb-6 block size-9 [clip-path:polygon(50%_0,100%_100%,0_100%)]"
                  style={{ background: ["#ff4d6d", "#ffb347", "#fff275", "#7cf5c4", "#4dc9ff", "#8b7bff"][i] }}
                />
                <h3 className="mb-[0.8rem] text-[20px] font-bold">{t}</h3>
                <p className="text-[14px] leading-[1.8] opacity-70">{b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-safety>
          <p className={eyebrow}>安心への取り組み</p>
          <h2 className={`${h2} mb-10`}>大切なお金だから、守り方も透明に。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
            {SAFETY.map((s) => (
              <div key={s.t} className={`rounded-[18px] p-8 ${panel}`} data-safe>
                <h3 className="text-[19px] font-bold text-[#7cf5c4]">{s.t}</h3>
                <p className="mt-3 text-[14px] leading-[1.9] opacity-75">{s.b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-steps>
          <p className={eyebrow}>口座開設の流れ</p>
          <h2 className={`${h2} mb-12`}>最短3分、窓口に行く必要はありません。</h2>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-8">
            {STEPS.map((s, i) => (
              <li key={s.t} className="relative border-t-2 border-[#7cf5c4] pt-6" data-step>
                <span className="font-grotesk text-[56px] leading-none font-bold text-[rgba(232,232,240,0.15)]">0{i + 1}</span>
                <h3 className="mt-2 text-[20px] font-bold">{s.t}</h3>
                <p className="mt-2 text-[14px] leading-[1.9] opacity-75">{s.b}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>よくあるご質問</p>
          <h2 className={`${h2} mb-10`}>はじめる前の疑問に</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[rgba(232,232,240,0.15)] last:border-b"
            buttonClass="py-6 text-[18px] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="font-grotesk text-[28px] text-[#7cf5c4]"
          />
        </section>

        <section className="flex min-h-svh flex-col items-center justify-center gap-12 px-[7vw] text-center">
          <h2 className="text-[clamp(40px,6.4vw,110px)] leading-[1.3] font-bold tracking-[-0.02em]">
            未来の色は、
            <br />
            <span className="text-[#7cf5c4]">自分で選ぶ。</span>
          </h2>
          <Magnetic>
            <button className={primary}>3分で口座開設</button>
          </Magnetic>
          <p className={small}>※ 架空の金融サービスです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
