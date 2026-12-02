"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { fadeUp, scrubWords } from "@/lib/anim";
import Runway from "./Runway";
import Cursor from "./Cursor";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// 写真の代わりにグラデーションで布の質感と人物のシルエットを表現する
const LOOKS = [
  { n: "01", name: "黒曜のコート", bg: "radial-gradient(ellipse 30% 45% at 50% 60%, #1b1b1b 60%, transparent 61%), radial-gradient(ellipse 9% 6.5% at 50% 18%, #1b1b1b 98%, transparent), linear-gradient(160deg,#3a342c,#0f0e0c)" },
  { n: "02", name: "シルクの余白", bg: "radial-gradient(ellipse 22% 48% at 50% 62%, #efe8dc 60%, transparent 61%), radial-gradient(ellipse 8% 6% at 50% 17%, #efe8dc 98%, transparent), linear-gradient(200deg,#b89b72,#2a2118)" },
  { n: "03", name: "灰のテーラード", bg: "radial-gradient(ellipse 34% 44% at 50% 62%, #0a0a0a 60%, transparent 61%), radial-gradient(ellipse 9% 6.5% at 50% 19%, #0a0a0a 98%, transparent), linear-gradient(180deg,#8a8580,#3e3b38)" },
  { n: "04", name: "夜のプリーツ", bg: "repeating-linear-gradient(90deg, rgba(0,0,0,.25) 0 6px, transparent 6px 14px), radial-gradient(ellipse 28% 46% at 50% 62%, #141414 60%, transparent 61%), radial-gradient(ellipse 8% 6% at 50% 18%, #141414 98%, transparent), linear-gradient(170deg,#5b4a39,#140f0b)" },
  { n: "05", name: "骨色のニット", bg: "radial-gradient(ellipse 30% 45% at 50% 62%, #f1ece4 60%, transparent 61%), radial-gradient(ellipse 9% 6.5% at 50% 18%, #f1ece4 98%, transparent), linear-gradient(140deg,#262320,#0a0a0a)" },
  { n: "06", name: "日蝕のドレス", bg: "radial-gradient(ellipse 36% 50% at 50% 66%, #b89b72 60%, transparent 61%), radial-gradient(ellipse 8% 6% at 50% 17%, #b89b72 98%, transparent), linear-gradient(190deg,#161412,#000)" },
];

const CHAPTERS = [
  { t: "色を、捨てる。", jp: "色を捨てたとき、かたちが語りはじめる。肩の線、袖の落ち方、歩いたときの裾の揺れ。黒は、それらを隠さずに見せる色です。", bg: LOOKS[0].bg },
  { t: "静かな鎧。", jp: "身を守るための服ではなく、心を守るための服。大事な商談の朝、袖を通すだけで背筋が伸びる一着を。", bg: LOOKS[1].bg },
  { t: "夜のための仕立て。", jp: "昼の会議から、夜の会食まで着替えずに。光を吸う生地と、わずかに光る縫い目が、照明の下で表情を変えます。", bg: LOOKS[3].bg },
];

const CRAFT = [
  { k: "72", u: "時間", l: "1着のコートを仕立てるのにかかる時間" },
  { k: "14", u: "工程", l: "黒を深くするための染めの回数" },
  { k: "3", u: "拠点", l: "尾州・パリ・ミラノのアトリエ" },
];

const WORK = [
  { t: "セットアップ", p: "¥148,000〜", b: "シワになりにくいウールで、出張の移動中も形が崩れません。" },
  { t: "白いシャツ", p: "¥32,000〜", b: "襟の高さを3種類から。ネクタイなしでも締まって見えます。" },
  { t: "ロングコート", p: "¥268,000〜", b: "PCを入れたバッグを肩にかけても、滑りにくい裏地を使用。" },
];

const STORES = [
  { city: "東京・銀座", addr: "東京都中央区銀座 0-0-0", hours: "11:00 — 20:00" },
  { city: "大阪・心斎橋", addr: "大阪府大阪市中央区心斎橋筋 0-0", hours: "11:00 — 20:00" },
  { city: "パリ・マレ", addr: "Rue Vieille du Temple, Paris", hours: "10:00 — 19:00" },
];

const kicker = "font-jp text-[12px] tracking-[0.35em] text-[#b89b72]";
const h2 = "font-jp text-[clamp(32px,4.4vw,68px)] leading-[1.35] font-medium";
const titleLine = "text-[clamp(80px,17vw,320px)]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      const split = SplitText.create("[data-title]", { type: "chars" });
      gsap.set("[data-title]", { visibility: "visible" });
      gsap.from(split.chars, {
        rotateX: -90,
        yPercent: 50,
        opacity: 0,
        transformOrigin: "50% 50% -40px",
        stagger: 0.06,
        duration: 1.4,
        ease: "expo.out",
        delay: 0.2,
      });
      gsap.from("[data-season]", { opacity: 0, letterSpacing: "1em", duration: 2, delay: 0.6, ease: "power3.out" });

      gsap.to("[data-title-top]", { xPercent: -30, scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });
      gsap.to("[data-title-bottom]", { xPercent: 30, scrollTrigger: { trigger: "[data-hero]", start: "top top", end: "bottom top", scrub: true } });

      gsap.utils.toArray<HTMLElement>("[data-editorial]").forEach((el) => {
        const img = el.querySelector("[data-photo]")!;
        gsap.fromTo(
          img,
          { clipPath: "inset(100% 0 0 0)" },
          { clipPath: "inset(0% 0 0 0)", duration: 1.4, ease: "expo.inOut", scrollTrigger: { trigger: el, start: "top 75%" } }
        );
        gsap.fromTo(img.firstElementChild, { scale: 1.4 }, { scale: 1, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
        gsap.from(el.querySelectorAll("[data-caption] > *"), { y: 30, opacity: 0, stagger: 0.1, scrollTrigger: { trigger: el, start: "top 60%" } });
      });

      scrubWords(q("[data-quote]"), 0.1);
      fadeUp("[data-craft]", q("[data-crafts]"), { stagger: 0.15 });
      fadeUp("[data-work]", q("[data-works]"), { stagger: 0.12 });
      gsap.from("[data-store]", {
        clipPath: "inset(0 0 100% 0)",
        stagger: 0.12,
        duration: 1.2,
        ease: "expo.inOut",
        scrollTrigger: { trigger: "[data-stores]", start: "top 70%" },
      });
    },
    { scope: root }
  );

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="noir" />
      <Cursor />
      <main ref={root} className="relative z-1 font-jp text-[#f1ece4] pointer-fine:cursor-none pointer-fine:[&_*]:cursor-none">
        <section className="flex h-svh flex-col justify-center overflow-hidden px-[4vw]" data-hero>
          <p className="mb-[3vh] text-[13px] tracking-[0.5em] text-[#b89b72]" data-season>
            2026 秋冬コレクション
          </p>
          <h1 className="flex flex-col font-serif leading-[0.82] font-normal perspective-[800px]" data-title data-intro>
            <span className={`${titleLine} tracking-[-0.03em]`} data-title-top>
              MAISON
            </span>
            <span className={`${titleLine} self-end text-[#b89b72]`} data-title-bottom>
              <em>Noir</em>
            </span>
          </h1>
        </section>

        <section className="flex flex-col gap-[20vh] px-[4vw] py-[10vh]">
          {CHAPTERS.map((e, i) => (
            <article key={e.t} className="grid grid-cols-[1.2fr_1fr] items-end gap-[6vw] max-[800px]:grid-cols-1" data-editorial>
              <div className={`aspect-[4/5] overflow-hidden ${i % 2 ? "order-2 max-[800px]:order-0" : ""}`} data-photo data-cursor="見る">
                <div className="size-full" style={{ background: e.bg }} />
              </div>
              <div data-caption>
                <span className={kicker}>第{i + 1}章</span>
                <h2 className="my-6 text-[clamp(36px,4.4vw,76px)] leading-[1.3] font-medium">{e.t}</h2>
                <p className="leading-[2] opacity-75">{e.jp}</p>
              </div>
            </article>
          ))}
        </section>

        <Runway looks={LOOKS} />

        <section className="flex min-h-svh flex-col justify-center px-[8vw] py-[10vh]">
          <p className="max-w-[1200px] text-[clamp(30px,4.4vw,72px)] leading-[1.5] font-medium" data-quote>
            「黒は、 色がないことでは ない。 言わないと 決めた すべてのことが、 そこに ある。」
          </p>
          <span className="mt-12 text-[13px] tracking-[0.3em] text-[#b89b72]">— クリエイティブ・ディレクター</span>
        </section>

        <section className="px-[4vw] py-[16vh]" data-crafts>
          <span className={kicker}>アトリエ</span>
          <h2 className={`${h2} mt-6 mb-16 max-w-[900px]`}>
            見えない場所に、
            <br />
            いちばん時間をかける。
          </h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-[4vw]">
            {CRAFT.map((c) => (
              <div key={c.l} className="border-t border-[rgba(241,236,228,0.25)] pt-8" data-craft>
                <strong className="font-serif text-[clamp(72px,9vw,150px)] leading-none font-normal text-[#b89b72]">
                  {c.k}
                  <small className="ml-2 font-jp text-[0.25em] text-[#f1ece4]">{c.u}</small>
                </strong>
                <p className="mt-4 text-[14px] leading-[1.9] opacity-70">{c.l}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[4vw] py-[16vh]" data-works>
          <span className={kicker}>働く人のための黒</span>
          <h2 className={`${h2} mt-6 mb-4`}>月曜の朝に、迷わない服。</h2>
          <p className="mb-14 max-w-[620px] leading-[2] opacity-75">毎日のスーツに疲れた人へ。オフィスでも会食でも浮かない、3つの定番を用意しました。</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-px bg-[rgba(241,236,228,0.15)]">
            {WORK.map((w) => (
              <motion.article key={w.t} className="flex flex-col gap-4 bg-[#0a0a0a]/85 p-9 backdrop-blur-[10px]" whileHover={{ backgroundColor: "rgba(184,155,114,0.18)" }} data-work data-cursor="詳しく">
                <h3 className="text-[26px] font-medium">{w.t}</h3>
                <p className="font-serif text-[20px] text-[#b89b72]">{w.p}</p>
                <p className="text-[14px] leading-[1.9] opacity-75">{w.b}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="px-[4vw] py-[16vh]" data-stores>
          <span className={kicker}>店舗</span>
          <h2 className={`${h2} mt-6 mb-14`}>採寸は、予約制で。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-6">
            {STORES.map((s) => (
              <div key={s.city} className="border border-[rgba(241,236,228,0.2)] p-8" data-store>
                <h3 className="text-[24px] font-medium">{s.city}</h3>
                <p className="mt-4 text-[14px] leading-[1.9] opacity-70">{s.addr}</p>
                <p className="text-[14px] opacity-70">営業時間 {s.hours}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-[rgba(241,236,228,0.15)] px-[4vw] pt-[14vh] pb-[20vh]">
          <h2 className="text-[clamp(40px,6.4vw,110px)] leading-[1.3] font-medium">
            新作の便りを、
            <br />
            <span className="text-[#b89b72]">いち早く。</span>
          </h2>
          <p className="mt-8 leading-[1.9] opacity-70">コレクションの発表と、店舗での内覧会のご案内をお送りします。</p>
          <form className="mt-12 flex max-w-[700px] border-b border-[#f1ece4]" onSubmit={(e) => e.preventDefault()}>
            <input
              type="email"
              placeholder="メールアドレス"
              aria-label="メールアドレス"
              className="flex-1 py-4 text-[clamp(18px,2vw,26px)] text-[#f1ece4] outline-none"
            />
            <motion.button className="text-[32px]" whileHover={{ x: 6 }} data-cursor="送信">
              →
            </motion.button>
          </form>
          <p className="mt-12 text-[12px] opacity-50">※ 架空のメゾンです</p>
        </footer>
      </main>
    </SmoothScroll>
  );
}
