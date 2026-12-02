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
import { charsIn, fadeUp, scrubWords } from "@/lib/anim";
import { NOTES, sillageState } from "./state";
import Blend from "./Blend";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// note は、その香りがいちばん長く印象に残る段階（0 トップ / 1 ミドル / 2 ラスト）
const FRAGRANCES = [
  { id: "01", name: "朝の温室", en: "Morning Glasshouse", note: 0, top: "ゆず · グリーンティー", mid: "すずらん", last: "ホワイトムスク", body: "朝露に濡れたガラスの温室。窓を開けた瞬間の、冷たく青い空気。" },
  { id: "02", name: "雨上がりの庭", en: "After the Rain", note: 1, top: "ベルガモット", mid: "イリス · ジャスミン", last: "ベチバー", body: "雨がやんだ直後、濡れた土と花の匂いが、いっせいに立ちのぼる。" },
  { id: "03", name: "夜の図書館", en: "Night Library", note: 2, top: "カルダモン", mid: "レザー · ティー", last: "サンダルウッド · アンバー", body: "閉館後の図書館。古い紙と木の書架、ランプの熱。" },
  { id: "04", name: "海辺の午後", en: "Seaside Afternoon", note: 0, top: "グレープフルーツ · 潮", mid: "ネロリ", last: "アンブレット", body: "日に焼けた肌と、乾いた風。少しだけ甘い、夏の終わりの匂い。" },
];

const QUIZ = [
  {
    q: "いちばん好きな時間帯は？",
    a: [
      ["早朝", 0],
      ["昼下がり", 1],
      ["真夜中", 2],
    ],
  },
  {
    q: "休日に行きたい場所は？",
    a: [
      ["海", 0],
      ["植物園", 1],
      ["古本屋", 2],
    ],
  },
  {
    q: "肌ざわりで選ぶなら？",
    a: [
      ["リネン", 0],
      ["シルク", 1],
      ["カシミヤ", 2],
    ],
  },
] as const;

const FAQ = [
  { q: "サンプルだけ買えますか？", a: "全8種から3本を選べる、2mlのサンプルセット（2,200円）をご用意しています。本品の購入時に、同じ金額を割り引きます。" },
  { q: "どこに付けるのがいいですか？", a: "手首や耳のうしろなど、体温の高いところに1〜2プッシュ。香りがやさしく広がります。" },
  { q: "香りはどれくらい続きますか？", a: "オードパルファムで、5〜7時間が目安です。ラストノートは服に移ると翌日まで残ることもあります。" },
  { q: "ギフトラッピングはできますか？", a: "無料で承ります。刻印サービス（ボトルに12文字まで）は +1,100円です。" },
];

const eyebrow = "font-serif text-[15px] italic tracking-[0.12em] text-[#e7c6a4]";
const h2 = "mt-3 font-serif text-[clamp(32px,4.4vw,64px)] leading-[1.3]";
const panel = "rounded-[4px] border border-[#e7c6a4]/12 bg-[#120e14]/70 backdrop-blur-[12px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState(0);
  const [minutes, setMinutes] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<string[]>(["01", "03"]);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.3, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 1 });
      scrubWords(q("[data-intro-text]"));

      // ノートのセクションで、付けてからの時間が進み、香りの粒子がトップからラストへ移ろう
      sillageState.note = 0;
      ScrollTrigger.create({
        trigger: "[data-notes]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const n = self.progress * 2.2;
          sillageState.note = Math.min(2, n);
          setNote(Math.min(2, Math.round(Math.min(2, n) - 0.1)));
          setMinutes(Math.round(Math.pow(self.progress, 2) * 360));
        },
        onLeaveBack: () => (sillageState.note = 0),
      });

      gsap.utils.toArray<HTMLElement>("[data-frag]").forEach((el, i) => {
        gsap.from(el, { opacity: 0, y: 50, duration: 1, delay: (i % 2) * 0.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
      });
      fadeUp("[data-quiz] > *", q("[data-quiz]"), { stagger: 0.1 });
      fadeUp("[data-sample] > *", q("[data-sample]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const cur = NOTES[note];
  const done = answers.length === QUIZ.length;
  // 回答の平均から、いちばん近い段階を持つ香りを選ぶ（同点なら先の香り）
  const avg = done ? answers.reduce((a, b) => a + b, 0) / answers.length : 0;
  const result = done ? FRAGRANCES.reduce((best, f) => (Math.abs(f.note - avg) < Math.abs(best.note - avg) ? f : best)) : null;

  const answer = (v: number) => {
    const next = [...answers, v];
    setAnswers(next);
    if (next.length === QUIZ.length) sillageState.note = next.reduce((a, b) => a + b, 0) / next.length;
  };
  const togglePick = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 3 ? [...p, id] : p));

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="sillage" />
      <main ref={root} className="relative z-1 font-jp text-[#f1e8df]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>Sillage — Maison de parfum, Tokyo</p>
          <h1 className="font-serif text-[clamp(56px,9vw,160px)] leading-[1] italic" data-title data-intro>
            Sillage
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] opacity-85" data-hero-sub>
            <p className="font-mincho text-[clamp(20px,2vw,26px)]">香りの移ろいを、かたちにする。</p>
            <p className="text-[14px] opacity-75">シヤージュ（sillage）は、人が通り過ぎたあとに残る、香りの余韻のこと。</p>
            <Magnetic className="self-start">
              <a href="#quiz" className="block rounded-full border border-[#e7c6a4]/50 px-[34px] py-[16px] font-bold transition-colors hover:bg-[#e7c6a4] hover:text-[#120e14]">
                香り診断をはじめる
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[620px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-intro-text>
            香水は、ひとつの香りではありません。付けた瞬間から数時間かけて、三つの層が順に現れては消えていく、小さな物語です。
          </p>
        </section>

        <section className="relative h-[420svh]" data-notes>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className="w-[min(100%,440px)]">
              <p className="font-grotesk text-[13px] tracking-[0.2em] opacity-60">付けてから</p>
              <p className="font-grotesk text-[clamp(44px,6vw,80px)] leading-none font-light tabular-nums">
                {String(Math.floor(minutes / 60)).padStart(2, "0")}:{String(minutes % 60).padStart(2, "0")}
              </p>
              <AnimatePresence mode="wait">
                <motion.div key={note} initial={{ opacity: 0, filter: "blur(10px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.6 }}>
                  <p className="mt-8 font-serif text-[18px] italic" style={{ color: cur.colors[0] }}>
                    {cur.label} note · {cur.time}
                  </p>
                  <h2 className="mt-2 font-mincho text-[clamp(30px,3.6vw,48px)] font-semibold">{cur.ja}</h2>
                  <p className="mt-4 leading-[2] opacity-80">{cur.body}</p>
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {cur.items.map((it) => (
                      <li key={it} className="rounded-full border px-4 py-1.5 text-[13px]" style={{ borderColor: `${cur.colors[1]}80` }}>
                        {it}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]">
          <p className={eyebrow}>Collection</p>
          <h2 className={`${h2} mb-12`}>Four stories</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-5">
            {FRAGRANCES.map((f) => (
              <motion.article key={f.id} className={`group relative overflow-hidden p-8 ${panel}`} whileHover="hover" initial="rest" animate="rest" onHoverStart={() => (sillageState.note = f.note)} data-frag>
                <motion.span
                  className="absolute -top-1/2 -right-1/3 size-[120%] rounded-full blur-[60px]"
                  style={{ background: NOTES[f.note].colors[1] }}
                  variants={{ rest: { opacity: 0.08, scale: 0.8 }, hover: { opacity: 0.25, scale: 1 } }}
                  transition={{ duration: 0.8 }}
                />
                <p className="relative font-serif text-[14px] italic opacity-60">
                  No.{f.id} — {f.en}
                </p>
                <h3 className="relative mt-3 font-mincho text-[30px] font-semibold">{f.name}</h3>
                <p className="relative mt-3 text-[14px] leading-[1.9] opacity-75">{f.body}</p>
                <dl className="relative mt-6 grid grid-cols-[64px_1fr] gap-y-2 border-t border-[#e7c6a4]/15 pt-5 text-[13px]">
                  {[
                    ["Top", f.top],
                    ["Middle", f.mid],
                    ["Last", f.last],
                  ].map(([k, v], i) => (
                    <div key={k} className="contents">
                      <dt className="font-serif italic" style={{ color: NOTES[i].colors[0] }}>
                        {k}
                      </dt>
                      <dd className="opacity-85">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="relative mt-6 font-serif text-[22px]">
                  ¥16,500 <small className="font-jp text-[11px] opacity-60">50ml</small>
                </p>
              </motion.article>
            ))}
          </div>
          <p className="mt-6 text-[12px] opacity-50">※ カードにカーソルを合わせると、背景の香りがその香水の印象に変わります</p>
        </section>

        <Blend />

        <section id="quiz" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[720px] p-[clamp(24px,4vw,48px)] ${panel}`} data-quiz>
            <p className={eyebrow}>Fragrance quiz</p>
            <h2 className={h2}>あなたの香りを探す</h2>
            <div className="mt-4 flex gap-1.5">
              {QUIZ.map((_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < answers.length ? "bg-[#e7c6a4]" : "bg-[#e7c6a4]/15"}`} />
              ))}
            </div>
            <div className="mt-8 min-h-[220px]">
              <AnimatePresence mode="wait">
                {!done ? (
                  <motion.div key={answers.length} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.35 }}>
                    <p className="font-grotesk text-[13px] opacity-50">
                      Q{answers.length + 1} / {QUIZ.length}
                    </p>
                    <p className="mt-2 font-mincho text-[24px] font-semibold">{QUIZ[answers.length].q}</p>
                    <div className="mt-6 grid grid-cols-3 gap-3">
                      {QUIZ[answers.length].a.map(([label, v]) => (
                        <motion.button
                          key={label}
                          onClick={() => answer(v)}
                          whileHover={{ y: -4 }}
                          whileTap={{ scale: 0.96 }}
                          className="rounded-[4px] border border-[#e7c6a4]/25 py-6 font-mincho text-[18px] transition-colors hover:border-[#e7c6a4] hover:bg-[#e7c6a4]/8"
                        >
                          {label}
                        </motion.button>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="result" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
                    <p className="text-[13px] opacity-60">あなたにおすすめの香りは</p>
                    <p className="mt-2 font-serif text-[15px] italic text-[#e7c6a4]">
                      No.{result!.id} — {result!.en}
                    </p>
                    <p className="mt-1 font-mincho text-[40px] font-extrabold">{result!.name}</p>
                    <p className="mt-3 leading-[1.9] opacity-80">{result!.body}</p>
                    <p className="mt-4 text-[13px] opacity-60">背景の粒子が、この香りの{NOTES[result!.note].ja}の姿に変わりました。</p>
                    <button onClick={() => setAnswers([])} className="mt-6 text-[14px] underline underline-offset-4 opacity-70 hover:opacity-100">
                      もう一度診断する
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[720px] p-[clamp(24px,4vw,48px)] ${panel}`} data-sample>
            <p className={eyebrow}>Sample set</p>
            <h2 className="mt-3 font-mincho text-[clamp(24px,3vw,36px)] font-semibold">3本を選んで、試す</h2>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {FRAGRANCES.map((f) => {
                const on = picked.includes(f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() => togglePick(f.id)}
                    aria-pressed={on}
                    className={`flex items-center gap-3 rounded-[4px] border p-4 text-left transition-colors ${on ? "border-[#e7c6a4] bg-[#e7c6a4]/10" : "border-[#e7c6a4]/15"}`}
                  >
                    <span className={`grid size-6 shrink-0 place-items-center rounded-full border text-[12px] ${on ? "border-[#e7c6a4] bg-[#e7c6a4] text-[#120e14]" : "border-[#e7c6a4]/30"}`}>
                      {on ? picked.indexOf(f.id) + 1 : ""}
                    </span>
                    <span className="font-mincho text-[16px]">{f.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <p className="text-[14px] opacity-75">{picked.length} / 3 本 選択中</p>
              <button disabled={picked.length !== 3} className="rounded-full bg-[#e7c6a4] px-8 py-4 font-bold text-[#120e14] transition-opacity disabled:opacity-30">
                ¥2,200 でカートへ
              </button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Questions</p>
          <h2 className={`${h2} mb-10`}>FAQ</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#e7c6a4]/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] opacity-70"
            iconClass="text-[28px] text-[#e7c6a4]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            あなたが去ったあとに、
            <br />
            残るもの。
          </h2>
          <Magnetic>
            <a href="#quiz" className="block rounded-full bg-[#b690d8] px-[40px] py-[20px] font-bold text-[#120e14]">
              香り診断をはじめる
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のフレグランスブランドです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
