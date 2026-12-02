"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp, horizontalScroll, scrubWords } from "@/lib/anim";
import Controls from "./Controls";
import { CAP, dropSake, pourTo, sakeState } from "./state";
import Label from "./Label";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const PROCESS = [
  { n: "一", title: "精米", en: "Polishing", body: "玄米の外側を削り、雑味のもとになるたんぱく質や脂質を落とす。大吟醸では半分以上を削ります。" },
  { n: "二", title: "洗米・浸漬", en: "Soaking", body: "削った米を洗い、ストップウォッチで秒単位まで計りながら水を吸わせる。吸水は蒸し上がりを決めます。" },
  { n: "三", title: "蒸米", en: "Steaming", body: "大きな甑（こしき）で、外は硬く中は柔らかい「外硬内軟」に蒸し上げます。" },
  { n: "四", title: "製麹", en: "Koji", body: "蒸米に麹菌をふりかけ、室温30℃の麹室で2日間。蔵人が夜通し温度を見守ります。" },
  { n: "五", title: "酒母", en: "Yeast starter", body: "麹と蒸米と水に酵母を加え、発酵の力強い「もと」を育てる。約2週間かかります。" },
  { n: "六", title: "醪", en: "Fermentation", body: "3回に分けて仕込み、低温でゆっくり30日。タンクの中で、ぷくぷくと泡が立ちのぼります。" },
  { n: "七", title: "上槽", en: "Pressing", body: "醪を袋に詰めて吊るし、自然に滴り落ちる「雫酒」だけを集めた一本もあります。" },
];

// 味わいマップ上の位置。x: 香り（0 穏やか〜1 華やか）、y: 味（0 淡麗〜1 濃醇）
const LINEUP = [
  { name: "澄川 純米大吟醸「雫」", ratio: 40, x: 0.88, y: 0.25, price: 5500, body: "袋吊りで滴った雫だけを瓶に。メロンのような香りと、水のように澄んだ後味。" },
  { name: "澄川 純米吟醸「川霧」", ratio: 55, x: 0.66, y: 0.42, price: 3200, body: "華やかさと米の旨みのちょうど真ん中。冷やしても常温でも。" },
  { name: "澄川 特別純米「蔵の水」", ratio: 60, x: 0.35, y: 0.55, price: 2400, body: "蔵の井戸水をそのまま映した、穏やかでやさしい食中酒。" },
  { name: "澄川 山廃純米「古道」", ratio: 70, x: 0.18, y: 0.86, price: 2800, body: "昔ながらの山廃仕込み。ぬる燗にすると、旨みと酸味がふくらみます。" },
];

const DATES = ["11/8 土", "11/9 日", "11/15 土", "11/16 日", "11/22 土"];

const FAQ = [
  { q: "蔵見学は無料ですか？", a: "見学は無料です。試飲つきのコース（1,000円）では、しぼりたての生酒を3種類飲み比べられます。" },
  { q: "車で行ってもいいですか？", a: "駐車場はありますが、運転される方の試飲はお断りしています。代わりに仕込み水をお出しします。" },
  { q: "お酒は通販で買えますか？", a: "全国に発送しています。生酒はクール便でお届けします。20歳未満の方への販売はいたしません。" },
  { q: "開けたお酒はいつまでに飲めばいいですか？", a: "冷蔵庫で立てて保存し、生酒は1週間、火入れのお酒は1か月を目安にお楽しみください。" },
];

const eyebrow = "font-serif text-[15px] italic tracking-[0.1em] text-[#5aa0c8]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,58px)] leading-[1.45] font-semibold";
const panel = "rounded-[16px] border border-[#e9e2cf]/10 bg-[#0e1420]/75 backdrop-blur-[12px]";

/** 精米歩合から、名乗れる特定名称 */
function category(ratio: number) {
  if (ratio <= 50) return "純米大吟醸";
  if (ratio <= 60) return "純米吟醸";
  return "純米";
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(55);
  const [date, setDate] = useState(DATES[0]);
  const [people, setPeople] = useState(2);
  const [adult, setAdult] = useState(false);
  const [sent, setSent] = useState(false);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.08, duration: 1.3, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 1 });
      // 徳利が降りてきて、八分目まで注ぐ
      gsap.delayedCall(1.2, () => pourTo(0.8));
      scrubWords(q("[data-intro-text]"));

      // 工程は横スクロール。1枚進むたびに、猪口にしずくが落ちる
      const tween = horizontalScroll(q("[data-process]"), q("[data-track]"));
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((el) => {
        ScrollTrigger.create({ trigger: el, containerAnimation: tween, start: "left 60%", onEnter: dropSake });
      });

      fadeUp("[data-map] > *", q("[data-map]"), { stagger: 0.1 });
      fadeUp("[data-item]", q("[data-lineup]"), { stagger: 0.08 });
      fadeUp("[data-visit] > *", q("[data-visit]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  // 精米歩合を下げる（よく削る）ほど香りは華やかに、味は淡麗になる
  const f = (ratio - 35) / 45;
  const px = 0.92 - f * 0.78;
  const py = 0.18 + f * 0.72;
  const nearest = LINEUP.reduce((best, it) => (Math.hypot(it.x - px, it.y - py) < Math.hypot(best.x - px, best.y - py) ? it : best));

  const changeRatio = (v: number) => {
    setRatio(v);
    sakeState.tint = 0.1 + ((v - 35) / 45) * 0.7;
  };

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="sumikawa" />
      <Controls />
      <main ref={root} className="relative z-1 font-jp text-[#e9e2cf]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>Sumikawa Brewery — est. 1886</p>
          <h1 className="font-mincho text-[clamp(44px,7.4vw,124px)] leading-[1.3] font-extrabold" data-title data-intro>
            一滴に、
            <br />
            百四十年の水。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] opacity-80" data-hero-sub>
            <p>澄川酒造は、雪解け水が湧く山あいの小さな酒蔵です。仕込み水も、米も、すべて蔵から見える範囲のもの。</p>
            <p className="text-[13px] leading-[1.9] text-[#8fc2e6]">猪口を長押しすると注げます。なみなみのときにマウスを大きく揺らすと、こぼれます。</p>
            <Magnetic className="self-start">
              <a href="#map" className="block rounded-full border border-[#e9e2cf]/40 px-[34px] py-[16px] font-bold transition-colors hover:bg-[#e9e2cf] hover:text-[#0e1420]">
                好みの一本を探す
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[640px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-intro-text>
            酒の八割は水でできています。だから、蔵の井戸がある場所から、決して動かない。百四十年、同じ水で仕込んできました。
          </p>
        </section>

        <section className="h-svh overflow-hidden" data-process>
          <div className="flex h-full w-max items-center gap-[4vw] px-[7vw]" data-track>
            <div className="w-[min(80vw,420px)] shrink-0">
              <p className={eyebrow}>Process</p>
              <h2 className={h2}>
                七つの工程で、
                <br />
                米は酒になる
              </h2>
              <p className="mt-6 text-[14px] opacity-60">→ スクロールで進む</p>
            </div>
            {PROCESS.map((p) => (
              <article key={p.n} className={`flex h-[62svh] w-[min(78vw,340px)] shrink-0 flex-col p-8 ${panel}`} data-step data-panel>
                <span className="font-mincho text-[72px] leading-none text-[#5aa0c8]/70">{p.n}</span>
                <p className="mt-auto font-serif text-[14px] italic opacity-60">{p.en}</p>
                <h3 className="mt-1 font-mincho text-[34px] font-semibold">{p.title}</h3>
                <p className="mt-4 text-[14px] leading-[1.9] opacity-75">{p.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="map" className="px-[7vw] py-[14vh]">
          <div className={`grid gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1fr_1.1fr] ${panel}`} data-map data-panel>
            <div className="flex flex-col gap-6">
              <div>
                <p className={eyebrow}>Taste map</p>
                <h2 className={h2}>
                  削るほど、
                  <br />
                  澄んでいく
                </h2>
                <p className="mt-3 text-[14px] leading-[1.9] opacity-70">精米歩合は、玄米を何%まで削ったか。数字が小さいほど、よく削っています。</p>
              </div>
              <label className="flex flex-col gap-3">
                <span className="flex items-end justify-between">
                  <span className="text-[13px] font-bold">精米歩合</span>
                  <span className="font-serif text-[48px] leading-none">
                    {ratio}
                    <small className="text-[18px]">%</small>
                  </span>
                </span>
                <input type="range" min={35} max={80} value={ratio} onChange={(e) => changeRatio(Number(e.target.value))} className="accent-[#5aa0c8]" />
                <span className="flex justify-between text-[11px] opacity-50">
                  <span>よく削る</span>
                  <span>米の旨みを残す</span>
                </span>
              </label>
              <p className="flex items-center gap-3">
                <span className="rounded-full bg-[#5aa0c8] px-4 py-1.5 text-[13px] font-bold text-[#0e1420]">{category(ratio)}</span>
                <span className="text-[13px] opacity-60">を名乗れます</span>
              </p>
              <AnimatePresence mode="wait">
                <motion.div key={nearest.name} className="rounded-2xl border border-[#e9e2cf]/12 p-5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <p className="text-[12px] opacity-60">いちばん近い一本</p>
                  <p className="mt-1 font-mincho text-[20px] font-semibold">{nearest.name}</p>
                  <p className="mt-2 text-[13px] leading-[1.8] opacity-75">{nearest.body}</p>
                  <p className="mt-3 font-serif text-[20px]">
                    ¥{nearest.price.toLocaleString()} <small className="text-[11px] opacity-60">720ml</small>
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="relative aspect-square w-full max-w-[520px] self-center justify-self-center">
              <div className="absolute inset-0 rounded-[12px] border border-[#e9e2cf]/12" />
              <div className="absolute top-1/2 right-4 left-4 h-px bg-[#e9e2cf]/15" />
              <div className="absolute top-4 bottom-4 left-1/2 w-px bg-[#e9e2cf]/15" />
              <span className="absolute top-3 left-1/2 -translate-x-1/2 text-[11px] opacity-60">淡麗</span>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] opacity-60">濃醇</span>
              <span className="absolute top-1/2 left-3 -translate-y-1/2 text-[11px] opacity-60 [writing-mode:vertical-rl]">穏やか</span>
              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-[11px] opacity-60 [writing-mode:vertical-rl]">華やか</span>
              {LINEUP.map((it) => (
                <div key={it.name} className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: `${it.x * 100}%`, top: `${it.y * 100}%` }}>
                  <span className={`mx-auto block size-3 rounded-full transition-colors ${nearest === it ? "bg-[#5aa0c8]" : "bg-[#e9e2cf]/40"}`} />
                  <span className={`mt-1 block text-[10px] whitespace-nowrap transition-opacity ${nearest === it ? "opacity-100" : "opacity-40"}`}>{it.name.split("「")[1]?.replace("」", "")}</span>
                </div>
              ))}
              <motion.div
                className="absolute size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#5aa0c8] bg-[#5aa0c8]/15"
                animate={{ left: `${px * 100}%`, top: `${py * 100}%` }}
                transition={{ type: "spring", stiffness: 200, damping: 22 }}
              />
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]" data-lineup>
          <p className={eyebrow}>Lineup</p>
          <h2 className={`${h2} mb-10`}>蔵の四本</h2>
          <ul>
            {LINEUP.map((it) => (
              <li key={it.name} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-2 border-t border-[#e9e2cf]/15 py-7 last:border-b md:grid-cols-[90px_1fr_auto]" data-item>
                <span className="font-serif text-[15px] text-[#5aa0c8] italic">{it.ratio}%</span>
                <span className="order-first font-mincho text-[clamp(20px,2.4vw,30px)] font-semibold transition-transform duration-500 group-hover:translate-x-2 md:order-none">{it.name}</span>
                <span className="font-serif text-[20px]">¥{it.price.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>

        <Label lineup={LINEUP} />

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[720px] p-[clamp(24px,4vw,48px)] ${panel}`} data-visit data-panel>
            <p className={eyebrow}>Brewery tour</p>
            <h2 className={h2}>蔵見学を予約する</h2>
            <p className="mt-8 text-[13px] font-bold">日にち（土日のみ・14:00〜）</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DATES.map((d) => (
                <button
                  key={d}
                  onClick={() => (setDate(d), setSent(false))}
                  className={`rounded-full border px-4 py-2 text-[14px] transition-colors ${date === d ? "border-[#5aa0c8] bg-[#5aa0c8] text-[#0e1420]" : "border-[#e9e2cf]/20"}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between">
              <span className="text-[13px] font-bold">人数</span>
              <div className="flex items-center gap-3">
                <button onClick={() => setPeople((n) => Math.max(1, n - 1))} className="size-9 rounded-full border border-[#e9e2cf]/25" aria-label="人数を減らす">
                  −
                </button>
                <span className="w-10 text-center font-serif text-[20px]">{people}名</span>
                <button onClick={() => setPeople((n) => Math.min(10, n + 1))} className="size-9 rounded-full border border-[#e9e2cf]/25" aria-label="人数を増やす">
                  +
                </button>
              </div>
            </div>
            <label className="mt-6 flex cursor-pointer items-center gap-3 text-[14px]">
              <input type="checkbox" checked={adult} onChange={(e) => (setAdult(e.target.checked), setSent(false))} className="size-5 accent-[#5aa0c8]" />
              試飲される方は全員20歳以上です
            </label>
            <button onClick={() => setSent(true)} disabled={!adult} className="mt-8 w-full rounded-full bg-[#e9e2cf] py-4 font-bold text-[#0e1420] transition-opacity disabled:cursor-not-allowed disabled:opacity-35">
              予約する
            </button>
            <AnimatePresence>
              {sent && (
                <motion.p className="mt-5 text-center text-[14px] text-[#8fc2e6]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {date} 14:00〜 {people}名さまで承りました（デモ）。
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Questions</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#e9e2cf]/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] opacity-70"
            iconClass="text-[28px] text-[#5aa0c8]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            今夜の一杯を、
            <br />
            澄川の水で。
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Magnetic>
              <button onClick={() => pourTo(CAP + 0.3)} className="block rounded-full bg-[#5aa0c8] px-[40px] py-[20px] font-bold text-[#0e1420]">
                升まで、なみなみ注ぐ
              </button>
            </Magnetic>
            <button onClick={dropSake} className="rounded-full border border-[#e9e2cf]/40 px-[30px] py-[18px] font-bold transition-colors hover:bg-[#e9e2cf] hover:text-[#0e1420]">
              もう一滴
            </button>
          </div>
          <p className="text-[12px] opacity-50">※ 架空の酒蔵です · 飲酒は20歳になってから</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
