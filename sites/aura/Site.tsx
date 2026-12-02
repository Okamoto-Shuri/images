"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp, scrubWords } from "@/lib/anim";
import Lab, { applyDrop } from "./Lab";
import { resetAuraState } from "./state";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const PRODUCTS = [
  { jp: "クラウド セラム", en: "Cloud Serum", kind: "美容液 30mL", price: "¥8,800", tone: "#f4a9c6", text: "空気を含んだような軽さで、角層のすみずみまで水分を届ける美容液。朝のメイク前にもべたつきません。" },
  { jp: "デュウ クリーム", en: "Dew Cream", kind: "ジェルクリーム 50g", price: "¥7,400", tone: "#a9cdfd", text: "朝露のようなみずみずしさを、夜まで閉じ込めるジェルクリーム。空調の効いたオフィスでも乾きにくい肌へ。" },
  { jp: "グロウ ミスト", en: "Glow Mist", kind: "ミスト化粧水 80mL", price: "¥4,200", tone: "#cdb8ff", text: "ひと吹きで光をまとう、微細なパール入りのミスト化粧水。メイクの上からも使えて、午後の顔色を整えます。" },
];

const INGREDIENTS = [
  { name: "白蓮エキス", body: "朝にだけ花開く白蓮のエキス。乾燥で揺らいだ肌を穏やかに整えます。" },
  { name: "米発酵液", body: "国産米を発酵させたうるおい成分。キメの整ったなめらかな肌へ。" },
  { name: "氷河水", body: "氷河から湧き出したミネラル水をベースに、すべての処方を組み立てています。" },
  { name: "ヒト型セラミド", body: "肌が本来持つバリア機能を支える成分。季節の変わり目のゆらぎに備えます。" },
];

const ROUTINE = [
  { time: "朝 7:00", t: "ミストで目覚める", b: "洗顔後、グロウ ミストを顔から20cm離してひと吹き。手のひらで包み込むようになじませます。" },
  { time: "朝 7:05", t: "セラムでうるおいを", b: "クラウド セラムを2プッシュ。頬から外側へ、押し込むように広げます。" },
  { time: "夜 23:00", t: "クリームで閉じ込める", b: "パール粒大のデュウ クリームを。首元までのばすと、翌朝の手触りが変わります。" },
];

const SKIN = [
  { id: "dry", label: "乾燥しやすい", pick: "デュウ クリーム", note: "油分と水分をバランスよく補い、夕方のつっぱりを防ぎます。" },
  { id: "oily", label: "テカりやすい", pick: "グロウ ミスト", note: "油分を足さずに水分だけを補給。日中のメイク直しにも。" },
  { id: "sensitive", label: "ゆらぎやすい", pick: "クラウド セラム", note: "低刺激処方で、季節の変わり目の肌をやさしく支えます。" },
  { id: "mixed", label: "部分によって違う", pick: "セラム ＋ クリーム", note: "Tゾーンはセラムのみ、頬にはクリームを重ねる使い分けがおすすめ。" },
];

const VOICES = ["「肌が呼吸しているみたい」", "「3日で手放せなくなった」", "「香りがとにかく心地いい」", "「朝のメイクのりが変わった」", "「パッケージまで美しい」"];

const FAQ = [
  { q: "敏感肌でも使えますか？", a: "全製品でパッチテストとアレルギーテストを実施しています。ただし、すべての方に刺激が起きないわけではありません。" },
  { q: "定期便はいつでも解約できますか？", a: "はい。回数の縛りはなく、次回お届け日の5日前までマイページから手続きできます。" },
  { q: "男性でも使えますか？", a: "もちろんです。無香料に近い、やわらかな香りなので、性別を問わずお使いいただけます。" },
  { q: "肌に合わなかった場合は？", a: "初回購入に限り、使用後でも30日以内なら全額返金いたします。" },
];

const label = "font-grotesk text-[12px] tracking-[0.3em] opacity-60";
const h2 = "text-[clamp(30px,4vw,56px)] leading-[1.4] font-bold";
const darkBtn = "rounded-full bg-[#3a2a2f] font-bold text-[#f6ede6]";
const card = "rounded-[28px] border border-white/70 bg-white/45 backdrop-blur-[20px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [skin, setSkin] = useState(SKIN[0].id);
  const current = SKIN.find((s) => s.id === skin)!;

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      charsIn("[data-title]", { stagger: 0.06, duration: 1.4, delay: 0.2, ease: "power4.out" });
      gsap.from("[data-hero-sub]", { opacity: 0, y: 20, delay: 1, duration: 1.2 });
      scrubWords(q("[data-philosophy]"), 0.08);

      gsap.utils.toArray<HTMLElement>("[data-product]").forEach((el) => {
        gsap.from(el.querySelector("[data-bottle]"), {
          yPercent: 30,
          rotate: -8,
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
        });
        gsap.from(el.querySelectorAll("[data-product-text] > *"), {
          y: 40,
          opacity: 0,
          stagger: 0.08,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 70%" },
        });
      });

      fadeUp("[data-routine-item]", q("[data-routine]"), { stagger: 0.15 });
      fadeUp("[data-ing-item]", q("[data-ingredients]"));
      fadeUp("[data-diag]", q("[data-diagnosis]"));
      gsap.to("[data-voices-track]", { xPercent: -50, duration: 30, ease: "none", repeat: -1 });
      fadeUp("[data-sub]", q("[data-subscription]"));
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      return resetAuraState;
    },
    { scope: root }
  );

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="aura" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#3a2a2f]">
        <Lab drops={PRODUCTS} />

        <section className="flex min-h-svh flex-col items-end justify-center gap-8 px-[7vw] py-[10vh]">
          <p className={label}>私たちの考え</p>
          <p className="max-w-[820px] text-[clamp(24px,3.4vw,50px)] leading-[1.7] font-medium" data-philosophy>
            肌は、止まっていない。 季節とともに、眠りとともに、 心の揺らぎとともに変わりつづける。 だから AURA は、変化に寄り添う 柔らかな処方だけをつくる。
          </p>
        </section>

        <section className="flex flex-col gap-[18vh] px-[7vw] py-[10vh]">
          {PRODUCTS.map((p, i) => (
            <article
              key={p.en}
              className="grid min-h-[80vh] grid-cols-2 items-center gap-[6vw] max-[800px]:grid-cols-1"
              style={{ "--tone": p.tone } as React.CSSProperties}
              data-product
            >
              <div className={`grid place-items-center ${i % 2 ? "order-2 max-[800px]:order-0" : ""}`}>
                <div
                  className="grid aspect-[1/2.1] w-[min(220px,50vw)] place-items-center rounded-[110px_110px_36px_36px] border border-white/80 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),var(--tone)_60%,rgba(255,255,255,0.6))] shadow-[0_50px_80px_-30px_var(--tone),inset_0_0_40px_rgba(255,255,255,0.8)] backdrop-blur-[10px]"
                  data-bottle
                >
                  <span className="font-serif text-[26px] tracking-[0.3em] text-[rgba(58,42,47,0.7)]">AURA</span>
                </div>
              </div>
              <div className={`flex flex-col gap-4 p-9 ${card}`} data-product-text>
                <span className={label}>商品 0{i + 1} — {p.kind}</span>
                <h2 className="text-[clamp(36px,4.2vw,64px)] leading-[1.2] font-medium">{p.jp}</h2>
                <p className="font-serif text-[15px] tracking-[0.15em] italic opacity-60">{p.en}</p>
                <p className="leading-[1.9]">{p.text}</p>
                <button onClick={() => applyDrop(p, { x: i % 2 ? 1 : -1, y: 0.6 })} className="self-start text-[13px] underline decoration-(--tone) decoration-2 underline-offset-4">
                  となりの肌に、ひとしずく落としてみる →
                </button>
                <div className="mt-4 flex items-center justify-between">
                  <strong className="font-grotesk text-[24px]">
                    {p.price}
                    <small className="ml-1 font-jp text-[12px] font-normal opacity-60">（税込）</small>
                  </strong>
                  <motion.button className={`${darkBtn} px-6 py-3.5 text-[14px]`} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}>
                    カートに入れる
                  </motion.button>
                </div>
              </div>
            </article>
          ))}
        </section>

        <section className="px-[7vw] py-[16vh]" data-routine>
          <p className={label}>使い方</p>
          <h2 className={`${h2} mt-4 mb-12`}>
            忙しい朝は5分、
            <br />
            夜はひと手間だけ。
          </h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-6">
            {ROUTINE.map((r, i) => (
              <div key={r.t} className={`flex flex-col gap-3 p-8 ${card}`} data-routine-item>
                <span className="font-grotesk text-[13px] tracking-[0.15em] text-[#c86b92]">
                  STEP {i + 1} ・ {r.time}
                </span>
                <h3 className="text-[22px] font-bold">{r.t}</h3>
                <p className="leading-[1.9] opacity-80">{r.b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="max-w-[1000px] px-[7vw] py-[16vh]" data-ingredients>
          <p className={label}>成分</p>
          <h2 className={`${h2} mt-4 mb-12`}>自然由来の、4つの柱。</h2>
          <Accordion
            items={INGREDIENTS.map((ing) => ({ q: ing.name, a: ing.body }))}
            dataAttr="data-ing-item"
            itemClass="border-t border-[rgba(58,42,47,0.2)] last:border-b"
            buttonClass="py-7 text-[clamp(24px,2.6vw,36px)] font-medium"
            bodyClass="max-w-[620px] pb-7 leading-loose"
            iconClass="font-grotesk text-[32px]"
          />
        </section>

        <section className="px-[7vw] py-[14vh]" data-diagnosis>
          <p className={label}>かんたん肌診断</p>
          <h2 className={`${h2} mt-4 mb-10`}>あなたの肌に合うのは？</h2>
          <div className="flex flex-wrap gap-3" data-diag>
            {SKIN.map((s) => (
              <button
                key={s.id}
                onClick={() => setSkin(s.id)}
                className={`relative rounded-full border border-[rgba(58,42,47,0.25)] px-6 py-3 text-[15px] ${skin === s.id ? "text-[#f6ede6]" : ""}`}
              >
                {skin === s.id && (
                  <motion.span layoutId="skin" className="absolute inset-0 rounded-full bg-[#3a2a2f]" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
                )}
                <span className="relative">{s.label}</span>
              </button>
            ))}
          </div>
          <div className={`mt-8 max-w-[720px] overflow-hidden p-9 ${card}`} data-diag>
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -16, filter: "blur(6px)" }}
                transition={{ duration: 0.35 }}
              >
                <p className="text-[14px] opacity-60">おすすめ</p>
                <p className="mt-2 text-[clamp(28px,3vw,40px)] font-bold text-[#c86b92]">{current.pick}</p>
                <p className="mt-4 leading-[1.9]">{current.note}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <section className="overflow-hidden py-[8vh]">
          <div className="flex w-max gap-[6vw] text-[clamp(26px,3.6vw,54px)] font-medium whitespace-nowrap" data-voices-track>
            {[...VOICES, ...VOICES].map((v, i) => (
              <span key={i}>{v}</span>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-subscription>
          <p className={label}>定期便</p>
          <h2 className={`${h2} mt-4 mb-12`}>なくなる前に、届く。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6">
            {[
              { t: "単品購入", p: "通常価格", l: ["送料 ¥550（¥5,500以上で無料）", "いつでも好きなときに"] },
              { t: "定期便", p: "毎回 15%オフ", l: ["送料無料", "お届け周期を30〜90日で調整", "回数の縛りなし"], hot: true },
            ].map((o) => (
              <div key={o.t} className={`flex flex-col gap-4 p-9 ${card} ${o.hot ? "outline-2 outline-[#c86b92]" : ""}`} data-sub>
                <h3 className="text-[22px] font-bold">{o.t}</h3>
                <p className="text-[32px] font-bold text-[#c86b92]">{o.p}</p>
                <ul className="flex flex-col gap-1.5 leading-[1.9]">
                  {o.l.map((x) => (
                    <li key={x}>・{x}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="max-w-[1000px] px-[7vw] py-[14vh]" data-faqs>
          <p className={label}>よくあるご質問</p>
          <h2 className={`${h2} mt-4 mb-10`}>はじめての方へ</h2>
          <Accordion
            items={FAQ}
            initial={-1}
            dataAttr="data-faq"
            itemClass="border-t border-[rgba(58,42,47,0.2)] last:border-b"
            buttonClass="py-6 text-[18px] font-bold"
            bodyClass="pb-6 leading-[1.9] opacity-80"
            iconClass="font-grotesk text-[28px]"
          />
        </section>

        <section className="flex min-h-svh flex-col items-center justify-center gap-12 px-[7vw] text-center">
          <h2 className="text-[clamp(40px,6.4vw,110px)] leading-[1.3] font-medium">
            今日から、
            <br />
            <span className="text-[#c86b92]">新しい習慣を。</span>
          </h2>
          <p className="leading-[1.9]">3品を7日分ずつ試せるトライアルセット ¥1,980（税込・送料無料）</p>
          <Magnetic>
            <button className={`${darkBtn} px-11 py-[22px]`}>トライアルセットを試す</button>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のブランドです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
