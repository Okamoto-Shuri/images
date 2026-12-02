"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { countUp, fadeUp, horizontalScroll, scrubWords } from "@/lib/anim";
import { dropInk, inkState, TINTS, type Drop } from "./state";
import Suzuri from "./Suzuri";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STEPS = [
  { n: "壱", t: "採煙", kana: "さいえん", body: "菜種油に灯芯を浸し、土器の蓋にたまる煤を、三日かけて少しずつ掻き集めます。", term: "3日" },
  { n: "弐", t: "膠練り", kana: "にかわねり", body: "湯煎で溶かした膠と煤を、職人が素手で練り上げます。熱いうちに、手早く。", term: "半日" },
  { n: "参", t: "型入れ", kana: "かたいれ", body: "梨の木の型に詰め、重しをかけて形を整えます。型は江戸時代から使い続けているもの。", term: "20分" },
  { n: "肆", t: "灰乾燥", kana: "はいかんそう", body: "木灰の中に埋め、毎日灰を替えながら、急がずに水分を抜いていきます。", term: "40日" },
  { n: "伍", t: "自然乾燥", kana: "しぜんかんそう", body: "藁で編んで天井から吊るし、奈良の冬の空気で、ゆっくりと乾かします。", term: "半年〜" },
];

const ITEMS = [
  { name: "玄 一番", kind: "固形墨・油煙", price: "¥8,800", note: "創業以来の定番。磨るほどに艶が増す、深い漆黒。", size: "1丁型（15g）" },
  { name: "初墨の箱", kind: "墨・硯・筆の一式", price: "¥16,500", note: "はじめての方に。机の上に置ける小さな硯つき。", size: "桐箱入り" },
  { name: "墨液 玄", kind: "液体墨", price: "¥2,200", note: "固形墨と同じ煤と膠でつくった、磨らずに使える墨。", size: "180mL" },
];

const NUMBERS = [
  { k: "287", u: "年", l: "享保二十四年（1739年）の創業から" },
  { k: "10", u: "分", l: "研修で墨を磨る時間" },
  { k: "340", u: "社", l: "研修を導入した企業" },
  { k: "96", u: "%", l: "「会議に集中できた」と答えた参加者" },
];

const FAQ = [
  { q: "書道の経験がなくても参加できますか？", a: "はい。研修は墨を磨るところから始めます。文字を上手に書くことが目的ではないので、筆を持つのが初めての方も歓迎です。" },
  { q: "オフィスまで来てもらえますか？", a: "東京・大阪・名古屋・福岡は出張で伺います。硯と墨は人数分お持ちするので、机と水だけご用意ください。" },
  { q: "固形墨はどのくらい使えますか？", a: "1日10分磨る場合、1丁型でおよそ半年です。短くなった墨は、墨挟みにつけて最後まで使えます。" },
  { q: "墨の香りが苦手なのですが。", a: "香料を入れない「無香」の墨もお作りしています。研修の申し込み時にお知らせください。" },
];

const eyebrow = "font-mincho text-[13px] tracking-[0.4em] text-[#b83a2b]";
const h2 = "font-mincho text-[clamp(30px,4vw,56px)] leading-[1.5] font-semibold";
const paper = "border border-[#1c1a17]/15 bg-[#f3efe6]/80 backdrop-blur-[6px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [tint, setTint] = useState(0);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      const dropOn = (trigger: Element, d: Drop, start = "top 55%") => ScrollTrigger.create({ trigger, start, onEnter: () => dropInk(d) });

      // 墨がにじんで浮かぶように、1文字ずつぼかしから現れる。同じ間合いで背景にも墨を落とす
      const split = SplitText.create("[data-title]", { type: "chars" });
      gsap.set("[data-title]", { visibility: "visible" });
      gsap.from(split.chars, { opacity: 0, filter: "blur(18px)", scale: 1.25, stagger: 0.14, duration: 2.2, delay: 0.5, ease: "power2.out" });
      [
        { x: 0.5, y: 0.9, size: 1.3, t: 0.2 },
        { x: 0.36, y: 0.82, size: 0.8, t: 1.1 },
        { x: 0.64, y: 0.86, size: 0.9, t: 1.8 },
      ].forEach(({ t, ...d }) => gsap.delayedCall(t, () => dropInk(d)));
      gsap.from("[data-hero-side] > *", { opacity: 0, y: 20, stagger: 0.15, delay: 1.6, duration: 1.2 });

      scrubWords(q("[data-origin-text]"));
      dropOn(q("[data-origin]"), { x: 0.2, y: 0.95, size: 1.2 });
      gsap.from("[data-origin-kanji]", {
        opacity: 0,
        filter: "blur(30px)",
        scale: 1.4,
        duration: 2.4,
        ease: "power2.out",
        scrollTrigger: { trigger: "[data-origin]", start: "top 55%" },
      });

      // 横スクロールの各工程が画面に入るたびに、墨を一滴
      const tween = horizontalScroll(q("[data-process]") as HTMLElement, q("[data-track]") as HTMLElement);
      gsap.utils.toArray<HTMLElement>("[data-step]").forEach((el, i) => {
        ScrollTrigger.create({
          trigger: el,
          containerAnimation: tween,
          start: "left 70%",
          onEnter: () => dropInk({ x: 0.3 + (i % 3) * 0.2, y: 0.95, size: 0.9 }),
        });
        gsap.from(el.querySelector("[data-step-n]"), {
          opacity: 0,
          filter: "blur(16px)",
          scale: 1.3,
          duration: 1.4,
          scrollTrigger: { trigger: el, containerAnimation: tween, start: "left 75%" },
        });
      });

      fadeUp("[data-item]", q("[data-items]"), { stagger: 0.15 });
      dropOn(q("[data-items]"), { x: 0.85, y: 0.95, size: 0.9 });

      countUp(q("[data-numbers]"));
      fadeUp("[data-number]", q("[data-numbers]"), { stagger: 0.1 });
      dropOn(q("[data-numbers]"), { x: 0.12, y: 0.95, size: 1.1 });
      fadeUp("[data-faq-item]", q("[data-faq]"), { stagger: 0.08 });

      // 落款を押す。朱の墨も一緒に落とす
      gsap.from("[data-seal]", {
        scale: 1.8,
        rotate: -18,
        opacity: 0,
        duration: 0.5,
        ease: "back.out(2.5)",
        scrollTrigger: { trigger: "[data-visit]", start: "top 60%", onEnter: () => dropInk({ x: 0.78, y: 0.7, size: 1, shu: true }) },
      });
      fadeUp("[data-visit-col]", q("[data-visit]"));

      return () => {
        inkState.drops.length = 0;
        inkState.tint = 0;
      };
    },
    { scope: root }
  );

  const chooseTint = (i: number) => {
    setTint(i);
    inkState.tint = i;
    dropInk({ x: 0.5, y: 0.9, size: 1.1 });
  };

  const t = TINTS[tint];

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="genboku" tone="light" />
      <main ref={root} className="relative font-jp text-[#1c1a17]">
        <section className="relative flex h-svh items-center justify-center">
          {/* 背景の墨が通ると、文字が白に反転する */}
          <h1
            className="font-mincho text-[clamp(48px,min(10vw,13svh),150px)] leading-[1.5] font-extrabold tracking-[0.12em] text-white mix-blend-difference [writing-mode:vertical-rl]"
            data-title
            data-intro
          >
            墨は、
            <br />
            水に還る。
          </h1>
          <div className="absolute bottom-[12vh] left-[6vw] flex flex-col gap-3 max-sm:bottom-[14vh]" data-hero-side>
            <span className="grid size-14 place-items-center bg-[#b83a2b] font-mincho text-[15px] leading-[1.1] font-semibold text-[#f3efe6] [writing-mode:vertical-rl]">
              玄墨
            </span>
            <p className="font-mincho text-[15px] tracking-[0.2em]">奈良 製墨所 玄墨</p>
            <p className="text-[12px] tracking-[0.2em] opacity-60">享保二十四年 創業</p>
          </div>
          <p className="absolute right-[6vw] bottom-[12vh] flex items-center gap-3 text-[12px] tracking-[0.3em] max-sm:hidden" data-hero-side>
            <span className="inline-block h-px w-12 origin-left animate-line bg-current" />
            <span>画面をクリックして、墨を落とす</span>
          </p>
        </section>

        <section className="relative grid min-h-[130svh] items-center gap-12 px-[6vw] py-[16vh] md:grid-cols-[1fr_1.4fr]" data-origin>
          <span
            className="justify-self-center font-mincho text-[clamp(160px,26vw,420px)] leading-none font-extrabold text-[#1c1a17]/85"
            aria-hidden
            data-origin-kanji
          >
            玄
          </span>
          <div className={`p-[clamp(28px,4vw,56px)] ${paper}`}>
            <p className={eyebrow}>玄墨について</p>
            <p className="mt-6 font-mincho text-[clamp(20px,2.4vw,34px)] leading-[2]" data-origin-text>
              墨は、煤と膠と、長い時間からできています。 硯で磨り、水にほどけたとき、はじめてその色が生まれる。 私たちは二百八十年あまり、その一滴のために墨をつくってきました。
            </p>
          </div>
        </section>

        <section className="relative h-svh overflow-hidden" data-process>
          <div className="flex h-full w-max items-center gap-[6vw] px-[6vw]" data-track>
            <div className="w-[min(420px,80vw)] shrink-0">
              <p className={eyebrow}>墨ができるまで</p>
              <h2 className={`${h2} mt-4`}>
                一丁の墨に、
                <br />
                およそ一年。
              </h2>
              <p className="mt-6 leading-[2] opacity-75">煤を集めてから店に並ぶまで、五つの工程はいまも手仕事です。</p>
            </div>
            {STEPS.map((s) => (
              <article key={s.t} className={`flex h-[62vh] w-[min(460px,78vw)] shrink-0 gap-8 p-10 ${paper}`} data-step>
                <span className="font-mincho text-[clamp(72px,8vw,120px)] leading-none font-extrabold [writing-mode:vertical-rl]" data-step-n>
                  {s.n}
                </span>
                <div className="flex flex-col">
                  <p className="text-[12px] tracking-[0.3em] opacity-60">{s.kana}</p>
                  <h3 className="mt-2 font-mincho text-[34px] font-semibold">{s.t}</h3>
                  <p className="mt-5 leading-[2] opacity-80">{s.body}</p>
                  <p className="mt-auto border-t border-[#1c1a17]/20 pt-4 text-[13px] tracking-[0.2em]">
                    期間 <strong className="ml-2 font-mincho text-[22px] text-[#b83a2b]">{s.term}</strong>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="px-[6vw] py-[16vh]">
          <p className={eyebrow}>墨の色</p>
          <h2 className={`${h2} mt-4`}>黒にも、いろいろな色がある。</h2>
          <p className="mt-4 max-w-[560px] leading-[2] opacity-75">選ぶと、背景に落ちる墨の色が変わります。薄くにじんだところに違いが出ます。</p>
          <div className={`mt-12 grid gap-10 p-[clamp(24px,4vw,48px)] md:grid-cols-[auto_1fr] md:items-center ${paper}`}>
            <div className="flex gap-2 md:flex-col">
              {TINTS.map((ti, i) => (
                <button
                  key={ti.name}
                  onClick={() => chooseTint(i)}
                  className={`relative px-5 py-3 text-left font-mincho text-[17px] tracking-[0.15em] max-sm:px-3 max-sm:text-[14px] ${tint === i ? "text-[#f3efe6]" : ""}`}
                  aria-pressed={tint === i}
                >
                  {tint === i && (
                    <motion.span layoutId="tint" className="absolute inset-0 bg-[#1c1a17]" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                  )}
                  <span className="relative">{ti.name}</span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={tint}
                className="grid gap-8 sm:grid-cols-[160px_1fr] sm:items-center"
                initial={{ opacity: 0, filter: "blur(10px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(10px)" }}
                transition={{ duration: 0.45 }}
              >
                <div className="aspect-square rounded-full" style={{ background: `radial-gradient(circle at 45% 45%, ${t.deep} 0 38%, ${t.light} 62%, transparent 72%)` }} />
                <div>
                  <p className="text-[12px] tracking-[0.3em] opacity-60">{t.kana}</p>
                  <h3 className="mt-2 font-mincho text-[clamp(32px,3.6vw,48px)] font-semibold">{t.name}</h3>
                  <p className="mt-4 max-w-[480px] leading-[2] opacity-80">{t.body}</p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <Suzuri tint={tint} />

        <section className="px-[6vw] py-[16vh]" data-items>
          <p className={eyebrow}>品書き</p>
          <h2 className={`${h2} mt-4 mb-12`}>机の上に、一丁の墨を。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-6">
            {ITEMS.map((it) => (
              <motion.article key={it.name} className={`flex flex-col gap-4 p-8 ${paper}`} whileHover={{ y: -8 }} data-item>
                <p className="text-[12px] tracking-[0.25em] text-[#b83a2b]">{it.kind}</p>
                <h3 className="font-mincho text-[28px] font-semibold">{it.name}</h3>
                <p className="leading-[1.9] opacity-80">{it.note}</p>
                <p className="mt-auto flex items-baseline justify-between border-t border-[#1c1a17]/20 pt-4">
                  <strong className="font-mincho text-[26px]">{it.price}</strong>
                  <span className="text-[13px] opacity-60">{it.size}（税込）</span>
                </p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="px-[6vw] py-[16vh]" data-numbers>
          <p className={eyebrow}>法人研修「磨墨の十分」</p>
          <h2 className={`${h2} mt-4`}>会議の前に、十分だけ墨を磨る。</h2>
          <p className="mt-4 max-w-[640px] leading-[2] opacity-75">
            硯に水を一滴。ゆっくり円を描くうちに、頭の中が静かになっていきます。職人がオフィスに伺い、道具一式をお持ちします。
          </p>
          <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-6">
            {NUMBERS.map((n) => (
              <div key={n.l} className={`p-7 ${paper}`} data-number>
                <strong className="font-mincho text-[clamp(52px,5.6vw,84px)] leading-none font-extrabold">
                  <span data-to={n.k}>0</span>
                  <small className="ml-1 text-[0.35em] font-semibold">{n.u}</small>
                </strong>
                <p className="mt-4 text-[14px] leading-[1.8] opacity-75">{n.l}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[6vw] py-[12vh]" data-faq>
          <p className={eyebrow}>よくある質問</p>
          <h2 className={`${h2} mt-4 mb-10`}>お問い合わせの前に。</h2>
          <div className={`px-[clamp(20px,3vw,40px)] ${paper}`}>
            <Accordion
              items={FAQ}
              itemClass="border-b border-[#1c1a17]/15 last:border-b-0"
              buttonClass="py-6 font-mincho text-[clamp(16px,1.6vw,20px)] font-semibold"
              bodyClass="pb-6 leading-[2] opacity-80"
              iconClass="text-[24px] text-[#b83a2b]"
              dataAttr="data-faq-item"
            />
          </div>
        </section>

        <section
          className="relative grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-12 overflow-hidden border-t border-[#1c1a17]/20 bg-[#f3efe6]/70 px-[6vw] pt-[14vh] pb-[22vh] backdrop-blur-[4px] [&_p]:leading-loose"
          data-visit
        >
          <div data-visit-col>
            <p className={eyebrow}>工房と店</p>
            <h2 className="mt-4 font-mincho text-[26px] font-semibold">奈良市 墨屋町 三丁目九番</h2>
            <p className="mt-2 text-[14px] opacity-70">近鉄「奈良駅」から徒歩八分</p>
          </div>
          <div data-visit-col>
            <p>営業時間 10:00 — 17:00</p>
            <p>定休日 火曜日</p>
            <p className="text-[14px] opacity-70">墨づくり見学は 10月〜4月（要予約）</p>
          </div>
          <div className="flex items-start justify-between gap-6" data-visit-col>
            <div>
              <Magnetic>
                <button className="bg-[#1c1a17] px-[34px] py-[18px] font-mincho tracking-[0.2em] text-[#f3efe6]">研修を相談する</button>
              </Magnetic>
              <p className="mt-6 text-[12px] opacity-50">※ 架空の製墨所です</p>
            </div>
            <span
              className="grid size-[92px] shrink-0 rotate-[-6deg] place-items-center border-[3px] border-[#b83a2b] font-mincho text-[26px] leading-[1.15] font-extrabold text-[#b83a2b] [writing-mode:vertical-rl]"
              data-seal
            >
              玄墨
            </span>
          </div>
        </section>
      </main>
    </SmoothScroll>
  );
}
