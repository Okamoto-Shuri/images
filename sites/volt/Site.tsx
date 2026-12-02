"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { motion, AnimatePresence } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import { setVoltPalette } from "./state";
import Launch from "./Launch";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// palette の先頭がメインの色。残りは背景のトンネルに混ぜる差し色
const COLORS = [
  { name: "イオン シアン", hex: "#00f0ff", palette: ["#00f0ff", "#2f6bff", "#b04dff", "#00ffa8", "#ff4fd8"] },
  { name: "アシッド ライム", hex: "#d4ff00", palette: ["#d4ff00", "#00ff9c", "#00d9ff", "#ffe600", "#ff5ca8"] },
  { name: "プラズマ レッド", hex: "#ff2d55", palette: ["#ff2d55", "#ff8a00", "#ff3dd2", "#ffd000", "#7a4dff"] },
  { name: "ヴォイド バイオレット", hex: "#8b5cff", palette: ["#8b5cff", "#ff3dcf", "#2f7bff", "#00e5ff", "#ff7a59"] },
  { name: "ソーラー オレンジ", hex: "#ffae00", palette: ["#ffae00", "#ff4d2e", "#ffe14d", "#ff2d8a", "#00d2ff"] },
];

const MODELS = [
  { name: "VOLT S", kind: "セダン", range: "620 km", price: 7980000 },
  { name: "VOLT GT", kind: "クーペ", range: "780 km", price: 12400000 },
  { name: "VOLT X", kind: "SUV", range: "540 km", price: 9600000 },
];

const SPECS = [
  { label: "0–100km/h 加速", to: "2.1", dec: "1", init: "0.0", unit: "秒" },
  { label: "航続距離", to: "780", init: "0", unit: "km" },
  { label: "最高出力", to: "1020", init: "0", unit: "馬力" },
];

const SAFETY = [
  { t: "全方位レーダー", b: "12個のセンサーが車体の周囲360度を常時監視。死角からの接近を知らせます。" },
  { t: "渋滞時の自動運転", b: "高速道路の渋滞中は、ハンドルから手を離して追従走行できます（レベル3）。" },
  { t: "自動駐車", b: "スマートフォンから車を呼び出し、狭い駐車場にも自動で出し入れします。" },
  { t: "無線アップデート", b: "購入後もソフトウェアが更新され、機能と航続距離が伸びていきます。" },
];

const FAQ = [
  { q: "自宅に充電設備がなくても大丈夫ですか？", a: "全国2,400か所の急速充電ステーションが使えます。マンションへの充電器設置も、管理組合との調整からお手伝いします。" },
  { q: "法人名義での購入・リースはできますか？", a: "はい。社用車としての一括導入や、カーシェア向けの車両管理システムもご用意しています。" },
  { q: "補助金は使えますか？", a: "国と自治体の補助金を合わせて、最大で約85万円の補助が受けられる場合があります。販売店で申請を代行します。" },
  { q: "バッテリーの保証期間は？", a: "8年または16万kmのいずれか早い方まで、容量70%を保証します。" },
];

const label = "font-jp text-[12px] tracking-[0.25em] opacity-60";
const h2 = "font-jp text-[clamp(30px,4.5vw,64px)] leading-[1.35] font-bold";
const glass = "border border-white/12 bg-[rgba(10,12,14,0.6)] backdrop-blur-[14px]";
const wheel =
  "absolute bottom-3.5 size-16 rounded-full border-[3px] border-[#222] bg-[radial-gradient(circle,#333_30%,#0a0a0a_32%,#0a0a0a_60%,#444_62%)]";
const yen = (n: number) => `¥${Math.round(n).toLocaleString("ja-JP")}`;

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [model, setModel] = useState(1);
  const [years, setYears] = useState(5);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      setVoltPalette(COLORS[0].palette);
      charsIn("[data-title]", { stagger: 0.08, duration: 1.2, ease: "back.out(1.6)", delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.9 });

      // スペック：ピン留めした区間でスクロールに合わせて数値が増える
      const nums = gsap.utils.toArray<HTMLElement>("[data-spec-num]");
      const ease = gsap.parseEase("power2.out");
      // 数値は 0.5 ずつずらして 1 ずつの区間で増やす。タイムラインの現在時刻から直接計算する
      const tl = gsap.timeline({
        scrollTrigger: { trigger: "[data-specs]", start: "top top", end: "+=180%", pin: true, scrub: 1 },
        onUpdate: () => {
          const t = tl.time();
          nums.forEach((el, i) => {
            const p = ease(gsap.utils.clamp(0, 1, t - i * 0.5));
            el.textContent = (parseFloat(el.dataset.to!) * p).toFixed(parseInt(el.dataset.dec ?? "0", 10));
          });
        },
      });
      nums.forEach((el, i) => {
        tl.from(el.closest("[data-spec]")!, { opacity: 0.15, duration: 0.4 }, i * 0.5);
      });
      tl.from("[data-spec-bar] i", { scaleX: 0, transformOrigin: "left", stagger: 0.5, duration: 1 }, 0);

      fadeUp("[data-model]", q("[data-models]"));
      countUp(q("[data-charge]"));
      fadeUp("[data-charge-item]", q("[data-charge]"));
      fadeUp("[data-safety-item]", q("[data-safety]"), { stagger: 0.08 });
      fadeUp("[data-lease-box]", q("[data-lease]"));
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const pick = (c: (typeof COLORS)[number]) => {
    setColor(c);
    setVoltPalette(c.palette);
  };

  // 頭金 20%、残りを金利 1.9% の元利均等で返す想定のざっくり試算
  const price = MODELS[model].price;
  const loan = price * 0.8;
  const r = 0.019 / 12;
  const n = years * 12;
  const monthly = (loan * r) / (1 - Math.pow(1 + r, -n));

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="volt" />
      <main ref={root} className="relative z-1 font-grotesk text-[#f2f5f7]" style={{ "--accent": color.hex } as React.CSSProperties}>
        <Launch />

        <section className="flex h-svh flex-col justify-center gap-[5vh] px-[8vw]" data-specs>
          {SPECS.map((sp) => (
            <div key={sp.label} className="grid grid-cols-[1fr_auto] items-end gap-x-8 gap-y-[0.8rem]" data-spec>
              <span className="font-jp text-[14px] tracking-[0.2em] opacity-70">{sp.label}</span>
              <strong className="row-span-2 text-right font-syne text-[clamp(56px,9vw,150px)] leading-[0.9] tabular-nums">
                <span data-spec-num data-to={sp.to} data-dec={sp.dec}>
                  {sp.init}
                </span>
                <small className="ml-2 font-jp text-[0.35em]">{sp.unit}</small>
              </strong>
              <div className="h-0.5 bg-white/15" data-spec-bar>
                <i className="block h-full bg-(--accent) shadow-[0_0_12px_var(--accent)]" />
              </div>
            </div>
          ))}
        </section>

        <section className="flex min-h-svh flex-col gap-12 px-[8vw] py-[14vh]">
          <div>
            <p className={label}>ボディカラー</p>
            <h2 className={`${h2} my-4`}>あなたの光の色を選ぶ。</h2>
            <p className="font-jp text-[14px] opacity-60">選んだ色を軸にした配色が、背景のトンネル全体に広がります。</p>
          </div>
          <div className="flex gap-[18px]">
            {COLORS.map((c) => (
              <button key={c.name} className="relative grid size-[54px] place-items-center" onClick={() => pick(c)} aria-label={c.name}>
                <span className="size-[34px] rounded-full shadow-[0_0_20px_currentColor]" style={{ background: c.hex }} />
                {color.name === c.name && (
                  <motion.span
                    layoutId="ring"
                    className="absolute inset-0 rounded-full border-2 border-white"
                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                  />
                )}
              </button>
            ))}
          </div>
          <div className={`overflow-hidden rounded-[28px] p-8 ${glass}`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={color.name}
                initial={{ opacity: 0, x: 60, filter: "blur(8px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -60, filter: "blur(8px)" }}
                transition={{ duration: 0.45 }}
                className="flex flex-col gap-8"
              >
                <span className={label}>VOLT GT — {color.name}</span>
                <div className="relative mx-auto h-[220px] w-full max-w-[760px]">
                  <div className="absolute right-[4%] bottom-10 left-[4%] h-[110px] bg-[linear-gradient(180deg,var(--accent),#111_90%)] [clip-path:polygon(0_70%,8%_40%,32%_30%,45%_0,72%_0,88%_35%,100%_50%,100%_100%,0_100%)] transition-[background] duration-500 ease-in-out" />
                  <div className="absolute right-[10%] bottom-5 left-[10%] h-5 bg-(--accent) opacity-80 blur-[24px]" />
                  <div className={wheel} style={{ left: "18%" }} />
                  <div className={wheel} style={{ right: "18%" }} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <section className="px-[8vw] py-[10vh]" data-models>
          <p className={label}>ラインナップ</p>
          <h2 className={`${h2} mt-4 mb-10`}>用途に合わせた、3つのかたち。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
            {MODELS.map((m) => (
              <motion.article key={m.name} className={`relative rounded-[22px] p-8 ${glass}`} whileHover={{ y: -10, borderColor: color.hex }} data-model>
                <h3 className="font-syne text-[40px] font-bold italic">{m.name}</h3>
                <p className="mb-6 font-jp text-[14px] text-(--accent)">{m.kind}</p>
                <dl className="flex flex-col gap-2.5">
                  <div className="flex justify-between font-jp text-[14px]">
                    <dt className="opacity-60">航続距離</dt>
                    <dd>{m.range}</dd>
                  </div>
                  <div className="flex justify-between font-jp text-[14px]">
                    <dt className="opacity-60">車両本体価格</dt>
                    <dd>{yen(m.price)}</dd>
                  </div>
                </dl>
                <span className="absolute top-8 right-8 text-[24px] text-(--accent)">→</span>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="grid min-h-[90svh] content-center gap-12 px-[8vw] py-[14vh]" data-charge>
          <div data-charge-item>
            <p className={label}>充電</p>
            <h2 className={`${h2} mt-4`}>
              コーヒー1杯のあいだに、
              <br />
              400km分。
            </h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-8">
            {[
              { to: "15", unit: "分", l: "10→80% の急速充電" },
              { to: "2400", unit: "か所", l: "全国の専用ステーション" },
              { to: "0", unit: "円", l: "購入後1年間の充電料金" },
            ].map((s) => (
              <div key={s.l} className="border-t border-white/20 pt-6" data-charge-item>
                <strong className="font-syne text-[clamp(52px,6vw,96px)] leading-none text-(--accent) tabular-nums">
                  <span data-to={s.to}>0</span>
                  <small className="ml-1 font-jp text-[0.35em] text-[#f2f5f7]">{s.unit}</small>
                </strong>
                <p className="mt-3 font-jp text-[14px] opacity-70">{s.l}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[8vw] py-[14vh]" data-safety>
          <p className={label}>安全技術</p>
          <h2 className={`${h2} mt-4 mb-10`}>速さより先に、安心を。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-px overflow-hidden rounded-[22px] bg-white/10">
            {SAFETY.map((s, i) => (
              <div key={s.t} className="bg-[rgba(10,12,14,0.85)] p-8 backdrop-blur-[14px]" data-safety-item>
                <span className="font-mono text-[13px] text-(--accent)">0{i + 1}</span>
                <h3 className="mt-3 mb-3 font-jp text-[20px] font-bold">{s.t}</h3>
                <p className="font-jp text-[14px] leading-[1.9] opacity-70">{s.b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[8vw] py-[14vh]" data-lease>
          <p className={label}>お支払いシミュレーション</p>
          <h2 className={`${h2} mt-4 mb-10`}>月々いくらで乗れる？</h2>
          <div className={`grid gap-10 rounded-[28px] p-9 md:grid-cols-2 ${glass}`} data-lease-box>
            <div className="flex flex-col gap-8 font-jp">
              <div>
                <p className="mb-3 text-[14px] opacity-70">モデル</p>
                <div className="flex flex-wrap gap-2">
                  {MODELS.map((m, i) => (
                    <button
                      key={m.name}
                      onClick={() => setModel(i)}
                      className={`rounded-full border px-5 py-2.5 font-grotesk text-[14px] transition-colors ${model === i ? "border-(--accent) bg-(--accent) text-black" : "border-white/25"}`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-3 flex justify-between text-[14px]">
                  <span className="opacity-70">お支払い期間</span>
                  <span>{years}年（{years * 12}回）</span>
                </p>
                <input
                  type="range"
                  min={2}
                  max={8}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className="w-full accent-(--accent)"
                  aria-label="お支払い期間（年）"
                />
              </div>
              <p className="text-[12px] leading-[1.8] opacity-50">頭金20%・金利1.9%で計算した目安です。補助金・下取りは含みません。</p>
            </div>
            <div className="flex flex-col justify-center gap-2">
              <p className="font-jp text-[14px] opacity-70">月々のお支払い（目安）</p>
              <p className="font-syne text-[clamp(48px,6vw,88px)] leading-none font-bold text-(--accent) tabular-nums">{yen(monthly)}</p>
              <p className="font-jp text-[14px] opacity-60">頭金 {yen(price * 0.2)}</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[8vw] py-[14vh]" data-faqs>
          <p className={label}>よくあるご質問</p>
          <h2 className={`${h2} mt-4 mb-10`}>EVが初めての方へ</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/15 last:border-b"
            buttonClass="py-6 font-jp text-[18px] font-bold"
            bodyClass="pb-7 font-jp leading-[1.9] opacity-75"
            iconClass="text-[28px] text-(--accent)"
          />
        </section>

        <section className="flex min-h-svh flex-col items-center justify-center gap-12 px-[8vw] text-center">
          <h2 className="font-jp text-[clamp(40px,6.4vw,110px)] leading-[1.25] font-bold">
            その加速を、
            <br />
            <span className="text-(--accent)">体で感じてください。</span>
          </h2>
          <Magnetic>
            <button className="rounded-full bg-(--accent) px-12 py-[22px] font-jp font-bold text-black shadow-[0_0_50px_var(--accent)] transition-[background-color,box-shadow] duration-500 ease-in-out">
              試乗を予約する
            </button>
          </Magnetic>
          <p className="font-jp text-[12px] opacity-50">※ 架空のメーカーです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
