"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, Reorder, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp, scrubWords } from "@/lib/anim";
import Knife from "./Knife";
import { INGREDIENTS, kasaneState, newLayer, setLayers, type IngredientId, type Layer } from "./state";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STACK_STEPS = [
  { title: "焼く", body: "スポンジは卵を湯煎で温めながら泡立て、きめ細かく。焼いた翌日、しっとり落ち着いてから使います。" },
  { title: "塗る", body: "生クリームは乳脂肪42%と35%をブレンド。軽いのに、口の中で消えずに残るコクを出します。" },
  { title: "かさねる", body: "いちごは断面が美しく並ぶよう、大きさをそろえて半割りに。層の厚さは、1mm単位で決めています。" },
];

const SIZES = [
  { id: "4", label: "4号", cm: 12, people: "2〜4人", price: 3800, k: 1 },
  { id: "5", label: "5号", cm: 15, people: "4〜6人", price: 4800, k: 1.4 },
  { id: "6", label: "6号", cm: 18, people: "6〜8人", price: 6200, k: 1.9 },
];

const PRESETS: { name: string; layers: IngredientId[] }[] = [
  { name: "ショートケーキ", layers: ["sponge", "cream", "berry", "sponge", "cream", "berry", "sponge", "cream"] },
  { name: "抹茶と苺", layers: ["matcha", "cream", "berry", "matcha", "cream", "berry", "matcha", "cream"] },
  { name: "ショコラ", layers: ["sponge", "choco", "jam", "sponge", "choco", "custard", "sponge", "choco"] },
];

const FAQ = [
  { q: "いつまでに注文すればいいですか？", a: "お受け取り日の3日前の18時までにご注文ください。ビルダーで作るケーキは、職人がひとつずつ組み立てます。" },
  { q: "アレルギーに対応できますか？", a: "卵・乳・小麦は全てのケーキに使っています。ナッツ（ピスタチオ）を含む層は、ビルダーで外すことができます。" },
  { q: "持ち歩ける時間は？", a: "保冷剤をお付けして、2時間ほどです。それ以上かかる場合はお知らせください。" },
  { q: "配送はできますか？", a: "東京23区内に限り、専用の冷蔵車でお届けします（1,100円）。" },
];

const MAX = 9;
const MIN = 2;

const eyebrow = "font-serif text-[16px] italic tracking-[0.04em] text-[#c9485b]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,58px)] leading-[1.45] font-semibold";
const panel = "rounded-[28px] border border-[#4a2a26]/8 bg-white/70 backdrop-blur-[12px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [layers, setLocal] = useState<Layer[]>(kasaneState.layers);
  const [size, setSize] = useState(1);
  const [plate, setPlate] = useState("Happy Birthday");
  const [days, setDays] = useState<string[]>([]);
  const [day, setDay] = useState(0);

  // 受け取り日は、ブラウザの今日から3日後以降の5日間
  useEffect(() => {
    const now = new Date();
    setDays(
      Array.from({ length: 5 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3 + i);
        return `${d.getMonth() + 1}/${d.getDate()}（${"日月火水木金土"[d.getDay()]}）`;
      })
    );
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.07, duration: 1.2, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // 最初の数層だけ、読み込み時に降らせておく
      kasaneState.stack = 0.15;
      kasaneState.cut = 0;
      ScrollTrigger.create({
        trigger: "[data-stack]",
        start: "top 80%",
        end: "bottom bottom",
        onUpdate: (self) => {
          kasaneState.stack = Math.max(0.15, self.progress);
          setStep(Math.min(STACK_STEPS.length - 1, Math.floor(self.progress * STACK_STEPS.length)));
        },
        onLeave: () => (kasaneState.stack = 1),
        onLeaveBack: () => (kasaneState.stack = 0.15),
      });
      // 次のセクションで、ひと切れを引き出して断面を見せる。以降は切ったまま
      ScrollTrigger.create({
        trigger: "[data-cut]",
        start: "top 70%",
        end: "center center",
        onUpdate: (self) => (kasaneState.cut = self.progress),
        onLeave: () => (kasaneState.cut = 1),
        onLeaveBack: () => (kasaneState.cut = 0),
      });
      scrubWords(q("[data-cut-text]"));

      fadeUp("[data-builder] > *", q("[data-builder]"), { stagger: 0.1 });
      fadeUp("[data-pickup] > *", q("[data-pickup]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const update = (next: Layer[]) => {
    setLocal(next);
    setLayers(next);
    // ビルダーを触ったら、すぐに積み上がった状態で見せる
    kasaneState.stack = 1;
  };
  const add = (id: IngredientId) => layers.length < MAX && update([...layers, newLayer(id)]);
  const remove = (uid: number) => layers.length > MIN && update(layers.filter((l) => l.uid !== uid));

  const sz = SIZES[size];
  const extras = layers.reduce((s, l) => s + INGREDIENTS[l.id].price, 0);
  const total = Math.round((sz.price + extras * sz.k) / 10) * 10;
  const height = layers.reduce((s, l) => s + INGREDIENTS[l.id].h, 0);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="kasane" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#4a2a26]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>Pâtisserie Kasane — Kagurazaka</p>
          <h1 className="font-mincho text-[clamp(44px,7.4vw,124px)] leading-[1.3] font-extrabold" data-title data-intro>
            層をかさねて、
            <br />
            ひと皿に。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] text-[#4a2a26]/75" data-hero-sub>
            <p>かさねは、断面の美しさにこだわる神楽坂の小さなケーキ屋です。層の組み合わせから、あなただけのケーキを。</p>
            <Magnetic className="self-start">
              <a href="#builder" className="block rounded-full bg-[#c9485b] px-[34px] py-[18px] font-bold text-white shadow-[0_14px_40px_rgba(201,72,91,0.3)]">
                ケーキを組み立てる
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="relative h-[300svh]" data-stack>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className="w-[min(100%,420px)]">
              <p className={eyebrow}>Layer by layer</p>
              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
                  <h2 className="mt-4 font-mincho text-[clamp(48px,6vw,88px)] font-extrabold">{STACK_STEPS[step].title}</h2>
                  <p className="mt-5 leading-[2] text-[#4a2a26]/75">{STACK_STEPS[step].body}</p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-10 flex gap-2">
                {STACK_STEPS.map((s, i) => (
                  <span key={s.title} className={`h-2 rounded-full transition-all duration-500 ${i === step ? "w-10 bg-[#c9485b]" : "w-2 bg-[#4a2a26]/20"}`} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="flex min-h-[140svh] items-center px-[7vw]" data-cut>
          <p className="max-w-[560px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-cut-text>
            フォークを入れる前に、まず断面を眺めてほしい。ケーキは、切ったときにいちばん美しくなるように作っています。
          </p>
        </section>

        <section id="builder" className="px-[7vw] py-[12vh]">
          <div className={`max-w-[640px] p-[clamp(22px,3.4vw,44px)] ${panel}`} data-builder>
            <p className={eyebrow}>Build your cake</p>
            <h2 className={h2}>
              層を選んで、
              <br />
              かさねる
            </h2>
            <div className="mt-6 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p.name} onClick={() => update(p.layers.map(newLayer))} className="rounded-full border border-[#4a2a26]/15 px-4 py-1.5 text-[13px] transition-colors hover:bg-[#4a2a26] hover:text-white">
                  {p.name}
                </button>
              ))}
            </div>
            <p className="mt-7 text-[13px] font-bold">
              材料を追加（上に重なります）{" "}
              <span className="ml-2 font-normal opacity-60">
                {layers.length} / {MAX} 層
              </span>
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(INGREDIENTS) as IngredientId[]).map((id) => (
                <motion.button
                  key={id}
                  onClick={() => add(id)}
                  disabled={layers.length >= MAX}
                  whileTap={{ scale: 0.94 }}
                  className="flex items-center gap-2 rounded-2xl border border-[#4a2a26]/10 bg-white/60 px-3 py-2.5 text-left text-[12px] disabled:opacity-40"
                >
                  <span className="size-4 shrink-0 rounded-full border border-[#4a2a26]/15" style={{ background: INGREDIENTS[id].color }} />
                  <span className="leading-[1.3]">{INGREDIENTS[id].name}</span>
                </motion.button>
              ))}
            </div>
            <p className="mt-7 text-[13px] font-bold">
              いまの層 <span className="ml-2 font-normal opacity-60">ドラッグで並べ替え · 上がてっぺん</span>
            </p>
            <Reorder.Group axis="y" values={[...layers].reverse()} onReorder={(v) => update([...v].reverse())} className="mt-3 flex flex-col gap-1.5">
              {[...layers].reverse().map((l) => (
                <Reorder.Item
                  key={l.uid}
                  value={l}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="flex cursor-grab items-center gap-3 rounded-xl bg-white/80 px-3 active:cursor-grabbing"
                  style={{ height: 14 + INGREDIENTS[l.id].h * 70 }}
                >
                  <span className="h-[70%] w-2 rounded-full" style={{ background: INGREDIENTS[l.id].color }} />
                  <span className="flex-1 text-[13px]">{INGREDIENTS[l.id].name}</span>
                  <button onClick={() => remove(l.uid)} disabled={layers.length <= MIN} className="px-2 text-[16px] opacity-50 hover:opacity-100 disabled:opacity-20" aria-label={`${INGREDIENTS[l.id].name}を外す`}>
                    ×
                  </button>
                </Reorder.Item>
              ))}
            </Reorder.Group>
            <p className="mt-3 text-[12px] opacity-50">高さ 約{(height * 5).toFixed(1)}cm · 背景のケーキに反映されます</p>

            <p className="mt-7 text-[13px] font-bold">サイズ</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {SIZES.map((s, i) => (
                <button key={s.id} onClick={() => setSize(i)} className={`rounded-2xl border-2 py-3 transition-colors ${size === i ? "border-[#c9485b] bg-[#c9485b]/8" : "border-[#4a2a26]/10"}`}>
                  <span className="block font-serif text-[20px]">{s.label}</span>
                  <span className="text-[11px] opacity-60">
                    {s.cm}cm · {s.people}
                  </span>
                </button>
              ))}
            </div>
            <label className="mt-7 flex flex-col gap-2">
              <span className="flex justify-between text-[13px] font-bold">
                チョコプレート
                <span className={`font-normal ${plate.length >= 16 ? "text-[#c9485b]" : "opacity-50"}`}>{plate.length} / 16</span>
              </span>
              <input
                value={plate}
                onChange={(e) => {
                  const v = e.target.value.slice(0, 16);
                  setPlate(v);
                  kasaneState.plate = v;
                }}
                className="rounded-full border border-[#4a2a26]/12 bg-white/70 px-5 py-3 font-serif text-[16px] italic outline-none focus:border-[#c9485b]"
              />
            </label>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#4a2a26]/10 pt-6">
              <AnimatePresence mode="popLayout">
                <motion.strong key={total} className="font-serif text-[40px]" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                  ¥{total.toLocaleString()}
                  <small className="ml-1 font-jp text-[12px] opacity-60">税込</small>
                </motion.strong>
              </AnimatePresence>
              <a href="#pickup" className="rounded-full bg-[#c9485b] px-8 py-4 font-bold text-white">
                受け取り日を選ぶ
              </a>
            </div>
          </div>
        </section>

        <Knife />

        <section id="pickup" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[720px] p-[clamp(24px,4vw,44px)] ${panel}`} data-pickup>
            <p className={eyebrow}>Pick up</p>
            <h2 className="mt-3 font-mincho text-[clamp(24px,3vw,36px)] font-semibold">受け取り日</h2>
            <div className="mt-6 flex flex-wrap gap-2">
              {days.map((d, i) => (
                <button key={d} onClick={() => setDay(i)} className={`rounded-full border px-4 py-2 text-[14px] transition-colors ${day === i ? "border-[#4a2a26] bg-[#4a2a26] text-white" : "border-[#4a2a26]/15"}`}>
                  {d}
                </button>
              ))}
            </div>
            <div className="mt-6 flex items-start gap-4 rounded-2xl bg-[#fff6ec] p-5">
              <div className="flex shrink-0 flex-col-reverse overflow-hidden rounded-md" aria-hidden>
                {layers.map((l) => (
                  <span key={l.uid} className="block w-12" style={{ height: INGREDIENTS[l.id].h * 30, background: INGREDIENTS[l.id].color }} />
                ))}
              </div>
              <p className="text-[14px] leading-[1.9]">
                {sz.label}（{sz.cm}cm）· {layers.length}層 · プレート「{plate || "なし"}」
                <br />
                <span className="opacity-70">{days[day] ?? ""} 11:00〜19:00 に、神楽坂店でお渡しします。</span>
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Questions</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#4a2a26]/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] text-[#4a2a26]/70"
            iconClass="text-[28px] text-[#c9485b]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            今日という日に、
            <br />
            一層ぶんの特別を。
          </h2>
          <Magnetic>
            <a href="#builder" className="block rounded-full bg-[#7a9a5a] px-[40px] py-[20px] font-bold text-white">
              ケーキを組み立てる
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のパティスリーです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
