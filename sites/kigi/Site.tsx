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
import { charsIn, countUp, fadeUp, scrubWords } from "@/lib/anim";
import { FABRICS, WOODS, kigiState } from "./state";
import Aging from "./Aging";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STEPS = [
  { n: "脚", en: "Legs", body: "木目の通った角材から、1本ずつ轆轤（ろくろ）で挽き出します。後ろ脚はわずかに反らせ、もたれたときの安定を生みます。" },
  { n: "貫", en: "Stretchers", body: "脚と脚をつなぐ細い横木。釘は使わず、ほぞ組みで差し込み、20年後も緩まない強さに。" },
  { n: "座枠", en: "Seat frame", body: "4本の脚を受けとめる座枠。角はすべて手で面を取り、どこに触れても柔らかい手ざわりです。" },
  { n: "座面", en: "Cushion", body: "張地は国内の機屋で織った布。張り替えもできるので、暮らしに合わせて色を変えられます。" },
  { n: "背", en: "Backrest", body: "背中の丸みに沿って曲げた一枚板。細い5本の背棒が、体重を分散して受けとめます。" },
];

const TABLES = [
  {
    id: 2,
    label: "2人用",
    w: 80,
    d: 80,
    chairs: [
      [0, -1],
      [0, 1],
    ],
  },
  {
    id: 4,
    label: "4人用",
    w: 140,
    d: 85,
    chairs: [
      [-0.5, -1],
      [0.5, -1],
      [-0.5, 1],
      [0.5, 1],
    ],
  },
  {
    id: 6,
    label: "6人用",
    w: 180,
    d: 90,
    chairs: [
      [-0.66, -1],
      [0, -1],
      [0.66, -1],
      [-0.66, 1],
      [0, 1],
      [0.66, 1],
    ],
  },
] as const;

const BASE_PRICE = 68000;
// 椅子の奥行き（cm）と、座るときに引く分
const CHAIR_D = 50;
const PULL = 15;
const AISLE = 60;

const FAQ = [
  { q: "納期はどれくらいですか？", a: "受注後に木取りから始めるため、約8週間です。在庫のある樹種・張地は2週間でお届けできます。" },
  { q: "修理はしてもらえますか？", a: "当工房の家具は、何年たっても修理を承ります。脚のぐらつき直しや塗装の塗り直し、張地の交換にも対応します。" },
  { q: "ショールームで座れますか？", a: "工房に併設したショールームで、すべての樹種・張地を試せます。予約なしでもご覧いただけます。" },
  { q: "無垢材は反ったり割れたりしませんか？", a: "2年以上かけて自然乾燥させた材だけを使っています。季節でわずかに動くのも無垢材の個性として、組み方で吸収しています。" },
];

const eyebrow = "font-serif text-[15px] italic tracking-[0.05em] text-[#6b4a2f]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,58px)] leading-[1.45] font-semibold";
const panel = "rounded-[20px] border border-[#3b2a1d]/8 bg-[#fbf7f0]/80 backdrop-blur-[12px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [wood, setWood] = useState(0);
  const [fabric, setFabric] = useState(0);
  const [qty, setQty] = useState(2);
  const [roomW, setRoomW] = useState(320);
  const [roomD, setRoomD] = useState(340);
  const [table, setTable] = useState(1);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.06, duration: 1.2, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });
      scrubWords(q("[data-intro-text]"));

      // 工程セクションを通過するあいだに、部材が順に組み上がる。通り過ぎた後は組み上がったまま
      kigiState.assemble = 0;
      ScrollTrigger.create({
        trigger: "[data-build]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          kigiState.assemble = self.progress * 1.08;
          setStep(Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length)));
        },
        onLeave: () => (kigiState.assemble = 1.1),
        onLeaveBack: () => (kigiState.assemble = 0),
      });

      fadeUp("[data-custom] > *", q("[data-custom]"), { stagger: 0.1 });
      fadeUp("[data-room] > *", q("[data-room]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      countUp(root.current!);
    },
    { scope: root }
  );

  const w = WOODS[wood];
  const f = FABRICS[fabric];
  const unit = BASE_PRICE + w.price;
  const tb = TABLES[table];
  // テーブルを部屋の中央に置き、椅子を引いた状態から壁までの距離を出す
  const sideGap = (roomD - tb.d) / 2 - CHAIR_D - PULL;
  const endGap = (roomW - tb.w) / 2;
  const ok = sideGap >= AISLE;

  const pickWood = (i: number) => {
    setWood(i);
    kigiState.wood = i;
  };
  const pickFabric = (i: number) => {
    setFabric(i);
    kigiState.fabric = i;
  };

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="kigi" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#3b2a1d]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>Kigi Furniture — Asahikawa workshop</p>
          <h1 className="font-mincho text-[clamp(44px,7vw,120px)] leading-[1.3] font-extrabold" data-title data-intro>
            一脚の椅子が、
            <br />
            組みあがるまで。
          </h1>
          <div className="flex max-w-[460px] flex-col gap-8 text-[16px] leading-[2] text-[#3b2a1d]/75" data-hero-sub>
            <p>北の森の木を、5人の職人が手で組む。木々（きぎ）は、長く使える椅子とテーブルの工房です。</p>
            <Magnetic className="self-start">
              <a href="#custom" className="block rounded-full bg-[#3b2a1d] px-[34px] py-[18px] font-bold text-[#fbf7f0]">
                椅子を選ぶ
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[110svh] items-center px-[7vw]">
          <p className="max-w-[620px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-intro-text>
            座るたびに手が触れる場所だから、一本ずつ削って、組んで、磨く。ひとつの椅子は、およそ60の工程でできています。
          </p>
        </section>

        <section className="relative h-[420svh]" data-build>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className="w-[min(100%,420px)]">
              <p className={eyebrow}>How it&apos;s made</p>
              <ol className="mt-6 flex gap-3">
                {STEPS.map((s, i) => (
                  <li
                    key={s.n}
                    className={`grid size-11 place-items-center rounded-full border font-mincho text-[15px] font-semibold transition-colors duration-500 ${i <= step ? "border-[#3b2a1d] bg-[#3b2a1d] text-[#fbf7f0]" : "border-[#3b2a1d]/20"}`}
                  >
                    {s.n.slice(0, 1)}
                  </li>
                ))}
              </ol>
              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.4 }}>
                  <p className="mt-10 font-serif text-[18px] text-[#6b4a2f] italic">
                    {String(step + 1).padStart(2, "0")} — {STEPS[step].en}
                  </p>
                  <h2 className="mt-2 font-mincho text-[clamp(36px,4vw,56px)] font-extrabold">{STEPS[step].n}</h2>
                  <p className="mt-5 leading-[2] text-[#3b2a1d]/75">{STEPS[step].body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section id="custom" className="px-[7vw] py-[14vh]">
          <div className={`max-w-[620px] p-[clamp(24px,3.4vw,44px)] ${panel}`} data-custom>
            <p className={eyebrow}>Customize</p>
            <h2 className={h2}>木と布を選ぶ</h2>
            <p className="mt-8 text-[13px] font-bold">
              樹種 <span className="ml-2 font-normal opacity-60">{w.name}</span>
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {WOODS.map((x, i) => (
                <button
                  key={x.id}
                  onClick={() => pickWood(i)}
                  className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-3 transition-colors ${wood === i ? "border-[#3b2a1d]" : "border-transparent bg-[#3b2a1d]/4"}`}
                >
                  <span
                    className="size-10 rounded-full shadow-[inset_0_-6px_10px_rgba(0,0,0,0.15)]"
                    style={{ background: `repeating-linear-gradient(95deg, ${x.color} 0 6px, color-mix(in srgb, ${x.color} 82%, #000) 6px 8px)` }}
                  />
                  <span className="text-[12px]">{x.name}</span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={w.id} className="mt-4 min-h-[3.8em] text-[14px] leading-[1.9] text-[#3b2a1d]/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {w.body}
              </motion.p>
            </AnimatePresence>
            <p className="mt-4 text-[13px] font-bold">
              張地 <span className="ml-2 font-normal opacity-60">{f.name}</span>
            </p>
            <div className="mt-3 flex gap-3">
              {FABRICS.map((x, i) => (
                <button
                  key={x.id}
                  onClick={() => pickFabric(i)}
                  aria-label={x.name}
                  className={`size-11 rounded-xl border border-[#3b2a1d]/15 transition-[box-shadow] ${fabric === i ? "shadow-[0_0_0_3px_#fbf7f0,0_0_0_5px_#3b2a1d]" : ""}`}
                  style={{ background: x.color }}
                />
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#3b2a1d]/10 pt-6">
              <div className="flex items-center gap-3">
                <button onClick={() => setQty((n) => Math.max(1, n - 1))} className="size-9 rounded-full border border-[#3b2a1d]/20 text-[18px]" aria-label="1脚減らす">
                  −
                </button>
                <span className="w-12 text-center font-serif text-[22px]">{qty}脚</span>
                <button onClick={() => setQty((n) => Math.min(8, n + 1))} className="size-9 rounded-full border border-[#3b2a1d]/20 text-[18px]" aria-label="1脚増やす">
                  +
                </button>
              </div>
              <AnimatePresence mode="popLayout">
                <motion.strong key={unit * qty} className="font-serif text-[34px]" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                  ¥{(unit * qty).toLocaleString()}
                  <small className="ml-1 font-jp text-[12px] opacity-60">税込</small>
                </motion.strong>
              </AnimatePresence>
            </div>
            <Aging wood={wood} />
            <p className="mt-4 text-[12px] opacity-50">※ 選んだ木と布が、背景の椅子に反映されます</p>
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]">
          <div className={`grid gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1fr_1.2fr] ${panel}`} data-room>
            <div className="flex flex-col gap-6">
              <div>
                <p className={eyebrow}>Room planner</p>
                <h2 className={h2}>部屋に置いてみる</h2>
                <p className="mt-3 text-[14px] leading-[1.9] opacity-70">椅子を引いて座ったとき、後ろを人が通れる {AISLE}cm が残るかを確かめます。</p>
              </div>
              <div className="flex gap-2">
                {TABLES.map((t, i) => (
                  <button key={t.id} onClick={() => setTable(i)} className={`relative rounded-full px-5 py-2 text-[14px] ${table === i ? "text-[#fbf7f0]" : "bg-[#3b2a1d]/6"}`}>
                    {table === i && <motion.span layoutId="kigi-table" className="absolute inset-0 rounded-full bg-[#2f4a3a]" />}
                    <span className="relative">{t.label}</span>
                  </button>
                ))}
              </div>
              {[
                { label: "部屋の幅", v: roomW, set: setRoomW },
                { label: "部屋の奥行き", v: roomD, set: setRoomD },
              ].map((x) => (
                <label key={x.label} className="flex flex-col gap-2">
                  <span className="flex justify-between text-[13px] font-bold">
                    {x.label}
                    <span className="font-serif text-[16px]">{x.v} cm</span>
                  </span>
                  <input type="range" min={200} max={500} step={10} value={x.v} onChange={(e) => x.set(Number(e.target.value))} className="accent-[#6b4a2f]" />
                </label>
              ))}
              <motion.p layout className={`rounded-2xl p-4 text-[14px] leading-[1.8] ${ok ? "bg-[#2f4a3a]/10 text-[#2f4a3a]" : "bg-[#c2553a]/12 text-[#9b3a22]"}`}>
                {ok ? `椅子の後ろに ${Math.round(sideGap)}cm あります。ゆったり通れます。` : `椅子の後ろが ${Math.max(0, Math.round(sideGap))}cm しかありません。ひとまわり小さいテーブルか、ベンチがおすすめです。`}
              </motion.p>
            </div>
            <div className="grid place-items-center rounded-[14px] bg-[#efe8dc] p-6">
              <svg viewBox="-20 -24 570 548" className="w-full max-w-[460px]">
                <motion.rect x={0} y={0} initial={false} animate={{ width: roomW, height: roomD }} className="fill-[#fbf7f0] stroke-[#3b2a1d]" strokeWidth={3} />
                <g transform={`translate(${roomW / 2} ${roomD / 2})`}>
                  {/* 通路として確保したい帯 */}
                  {[-1, 1].map((s) => (
                    <motion.rect
                      key={s}
                      x={-roomW / 2 + 4}
                      initial={false}
                      animate={{ y: s < 0 ? -tb.d / 2 - CHAIR_D - PULL - AISLE : tb.d / 2 + CHAIR_D + PULL, width: roomW - 8 }}
                      height={AISLE}
                      className={ok ? "fill-[#2f4a3a]/8" : "fill-[#c2553a]/20"}
                    />
                  ))}
                  <motion.rect initial={false} animate={{ x: -tb.w / 2, y: -tb.d / 2, width: tb.w, height: tb.d }} rx={6} className="fill-[#c9a57a]" style={{ fill: WOODS[wood].color }} />
                  {tb.chairs.map(([cx, side], i) => (
                    <motion.rect
                      key={`${tb.id}-${i}`}
                      width={44}
                      height={CHAIR_D}
                      rx={8}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, x: cx * (tb.w / 2) - 22, y: side < 0 ? -tb.d / 2 - CHAIR_D - PULL : tb.d / 2 + PULL }}
                      style={{ fill: FABRICS[fabric].color }}
                      className="stroke-[#3b2a1d]/40"
                      strokeWidth={1.5}
                    />
                  ))}
                </g>
                <text x={roomW / 2} y={-6} textAnchor="middle" className="fill-[#3b2a1d]/60 text-[13px]">
                  {roomW} cm
                </text>
                <text x={roomW + 6} y={roomD / 2} className="fill-[#3b2a1d]/60 text-[13px]">
                  {roomD}
                </text>
              </svg>
              <p className="mt-2 text-[12px] opacity-50">テーブルの左右の余白 {Math.round(endGap)}cm</p>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <p className={eyebrow}>The workshop</p>
          <h2 className={`${h2} mb-12`}>数字で見る、木々の工房</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-6">
            {[
              { to: 120, unit: "年", k: "使う木の平均樹齢" },
              { to: 60, unit: "工程", k: "椅子1脚ができるまで" },
              { to: 2, unit: "年", k: "木材の自然乾燥" },
              { to: 5, unit: "人", k: "工房の職人" },
            ].map((s) => (
              <div key={s.k} className="border-t-2 border-[#3b2a1d] pt-5">
                <p className="font-serif text-[64px] leading-none">
                  <span data-to={s.to}>0</span>
                  <small className="ml-1 font-jp text-[16px]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-65">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Questions</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#3b2a1d]/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] text-[#3b2a1d]/70"
            iconClass="text-[28px] text-[#6b4a2f]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold">
            孫の代まで、
            <br />
            座れる椅子を。
          </h2>
          <Magnetic>
            <a href="#custom" className="block rounded-full bg-[#2f4a3a] px-[40px] py-[20px] font-bold text-[#fbf7f0]">
              ショールームで座ってみる
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の家具工房です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
