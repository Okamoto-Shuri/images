"use client";

import { useEffect, useRef, useState } from "react";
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
import Atelier from "./Atelier";
import { ARTWORKS, museumState } from "./state";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const EXHIBITIONS = [
  { tag: "開催中", title: "東雲 — 篠原透と夜明けの画家たち", date: "2026.10.3 — 2027.1.24", room: "企画展示室 1・2", color: "#e0707a" },
  { tag: "開催中", title: "水と紙のあいだ", date: "2026.9.12 — 2026.12.6", room: "コレクション展示室", color: "#7cc6b8" },
  { tag: "次回", title: "都市の譜面 — モダニズムと格子", date: "2027.2.13 — 2027.5.9", room: "企画展示室 1・2", color: "#6a8fd4" },
  { tag: "次回", title: "月を描く — 金と銀の日本画", date: "2027.6.5 — 2027.8.29", room: "企画展示室 3", color: "#e6c878" },
];

const TICKETS = [
  { id: "adult", label: "一般", price: 1800 },
  { id: "student", label: "大学生", price: 1200 },
  { id: "child", label: "高校生以下", price: 0 },
];

const SLOTS = ["10:00", "11:30", "13:00", "14:30", "16:00"];

const HOURS = [
  { d: "火〜木・日", h: "10:00 — 18:00" },
  { d: "金・土", h: "10:00 — 20:00" },
  { d: "月", h: "休館（祝日の場合は翌平日）" },
];

const FAQ = [
  { q: "写真撮影はできますか？", a: "コレクション展示室は、フラッシュを使わなければ撮影できます。企画展は作品ごとに異なるため、会場の表示をご確認ください。" },
  { q: "日時指定券がなくても入れますか？", a: "当日券もご用意していますが、週末は売り切れることがあります。オンラインでの事前購入をおすすめします。" },
  { q: "車いすやベビーカーで回れますか？", a: "全館段差なく回れます。車いす・ベビーカーの貸し出しも受付で行っています。" },
  { q: "音声ガイドはありますか？", a: "ご自身のスマートフォンで無料で聞けます。日本語・英語・中国語・韓国語に対応しています。" },
];

const eyebrow = "font-serif text-[15px] italic tracking-[0.1em] text-[#c9a86a]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,60px)] leading-[1.45] font-semibold";
const panel = "rounded-[4px] border border-[#ece5d8]/10 bg-[#0d0b0a]/75 backdrop-blur-[10px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [walking, setWalking] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({ adult: 1, student: 0, child: 0 });
  const [slot, setSlot] = useState(SLOTS[1]);
  const [done, setDone] = useState(false);
  const [today, setToday] = useState<{ open: boolean; label: string } | null>(null);

  // 開館状況はブラウザの時計で判定する（サーバーとの食い違いを避けるためマウント後に）
  useEffect(() => {
    const now = new Date();
    const day = now.getDay();
    const close = day === 5 || day === 6 ? 20 : 18;
    const h = now.getHours() + now.getMinutes() / 60;
    if (day === 1) setToday({ open: false, label: "本日は休館日です" });
    else if (h < 10) setToday({ open: false, label: "本日は 10:00 に開館します" });
    else if (h >= close) setToday({ open: false, label: "本日の開館時間は終了しました" });
    else setToday({ open: true, label: `ただいま開館中 · ${close}:00 まで` });
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.08, duration: 1.4, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 1 });

      // 回廊セクションを通過するあいだ、カメラが奥へ歩いていく
      museumState.walk = 0;
      ScrollTrigger.create({
        trigger: "[data-corridor]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          museumState.walk = self.progress;
          setActive(Math.min(ARTWORKS.length - 1, Math.floor(self.progress * ARTWORKS.length)));
        },
        onToggle: (self) => setWalking(self.isActive),
        onLeave: () => (museumState.walk = 1),
        onLeaveBack: () => (museumState.walk = 0),
      });

      ScrollTrigger.create({
        trigger: "[data-atelier]",
        start: "top bottom",
        end: "bottom top",
        onUpdate: (self) => {
          const p = self.progress;
          museumState.atelier = gsap.utils.clamp(0, 1, Math.min((p - 0.1) / 0.2, (0.9 - p) / 0.2));
        },
        onLeave: () => (museumState.atelier = 0),
        onLeaveBack: () => (museumState.atelier = 0),
      });
      gsap.from("[data-atelier-panel]", { y: 50, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: "[data-atelier]", start: "top 30%" } });

      scrubWords(q("[data-statement]"));
      gsap.utils.toArray<HTMLElement>("[data-ex]").forEach((el, i) => {
        gsap.from(el, { opacity: 0, y: 40, duration: 1, delay: i * 0.08, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
      });
      fadeUp("[data-visit] > *", q("[data-visit]"), { stagger: 0.12 });
      fadeUp("[data-ticket] > *", q("[data-ticket]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const art = ARTWORKS[active];
  const total = TICKETS.reduce((s, t) => s + t.price * counts[t.id], 0);
  const people = Object.values(counts).reduce((a, b) => a + b, 0);
  const change = (id: string, d: number) => {
    setDone(false);
    setCounts((c) => ({ ...c, [id]: Math.max(0, Math.min(8, c[id] + d)) }));
  };

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="shinonome" />
      <main ref={root} className="relative z-1 font-jp text-[#ece5d8]">
        <section className="flex min-h-svh flex-col justify-end gap-8 px-[7vw] pb-[16vh]">
          <p className="font-serif text-[16px] tracking-[0.3em] text-[#c9a86a] italic">Shinonome Museum of Art</p>
          <h1 className="font-mincho text-[clamp(56px,10vw,180px)] leading-[1.1] font-extrabold tracking-[0.04em]" data-title data-intro>
            東雲美術館
          </h1>
          <div className="flex flex-wrap items-end justify-between gap-8" data-hero-sub>
            <div>
              <p className="text-[13px] tracking-[0.2em] text-[#c9a86a]">企画展</p>
              <p className="mt-2 font-mincho text-[clamp(20px,2.2vw,30px)]">東雲 — 篠原透と夜明けの画家たち</p>
              <p className="mt-1 font-serif text-[15px] italic opacity-70">2026.10.3 — 2027.1.24</p>
            </div>
            <p className="flex items-center gap-2 text-[13px] opacity-80">
              <span className="animate-bounce">↓</span> スクロールで、回廊を歩く
            </p>
          </div>
        </section>

        <section className="relative" style={{ height: `${ARTWORKS.length * 90}svh` }} data-corridor>
          {/* キャプションは、作品が掛かっている壁と反対側に出して絵を隠さない */}
          <div className={`sticky top-0 flex h-svh items-end px-[7vw] pb-[14vh] ${active % 2 === 0 ? "justify-end" : "justify-start"}`}>
            <AnimatePresence mode="wait">
              {walking && (
                <motion.div
                  key={active}
                  className={`w-[min(100%,380px)] p-7 ${panel}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center justify-between font-serif text-[14px] text-[#c9a86a] italic">
                    <span>No. {String(active + 1).padStart(2, "0")}</span>
                    <span className="flex gap-1">
                      {art.palette.map((c) => (
                        <i key={c} className="size-3 rounded-full" style={{ background: c }} />
                      ))}
                    </span>
                  </div>
                  <h2 className="mt-3 font-mincho text-[28px] font-semibold">{art.title}</h2>
                  <p className="mt-2 text-[14px]">
                    {art.artist}
                    <span className="ml-2 font-serif italic opacity-60">{art.year}</span>
                  </p>
                  <p className="mt-1 text-[12px] opacity-55">{art.medium}</p>
                  <div className="mt-5 h-px w-full bg-[#ece5d8]/15">
                    <motion.div className="h-full bg-[#c9a86a]" animate={{ width: `${((active + 1) / ARTWORKS.length) * 100}%` }} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* アトリエ：回廊の突き当たりの額に、自分の絵を描く */}
        <section className="relative h-[220svh]" data-atelier>
          <div className="pointer-events-none sticky top-0 flex h-svh items-end px-[7vw] pb-[10vh] max-md:pb-16">
            <Atelier />
          </div>
        </section>

        <section className="flex min-h-svh items-center px-[7vw] py-[14vh]">
          <p className="max-w-[900px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-statement>
            夜と朝のあいだ、空がいちばん多くの色を持つ時間を、昔の人は「東雲」と呼びました。この美術館は、まだ名前のつかない色を見つけにくる場所でありたいと思っています。
          </p>
        </section>

        <section className="px-[7vw] py-[14vh]">
          <p className={eyebrow}>Exhibitions</p>
          <h2 className={`${h2} mb-10`}>展覧会</h2>
          <ul>
            {EXHIBITIONS.map((e) => (
              <li key={e.title} data-ex>
                <motion.a
                  href="#ticket"
                  className="group relative grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 overflow-hidden border-t border-[#ece5d8]/15 py-8 md:grid-cols-[90px_1fr_auto]"
                  initial="rest"
                  whileHover="hover"
                  animate="rest"
                >
                  <motion.span
                    className="absolute inset-0 origin-left"
                    style={{ background: e.color }}
                    variants={{ rest: { scaleX: 0 }, hover: { scaleX: 1 } }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  />
                  <span className="relative text-[12px] tracking-[0.2em] transition-colors group-hover:text-[#0d0b0a]">{e.tag}</span>
                  <span className="relative font-mincho text-[clamp(20px,2.6vw,36px)] font-semibold transition-[color,translate] duration-500 group-hover:translate-x-3 group-hover:text-[#0d0b0a]">
                    {e.title}
                  </span>
                  <span className="relative col-start-2 text-[13px] opacity-70 transition-colors group-hover:text-[#0d0b0a] group-hover:opacity-100 md:col-start-3 md:text-right">
                    <span className="font-serif italic">{e.date}</span>
                    <br />
                    {e.room}
                  </span>
                </motion.a>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-6 px-[7vw] py-[14vh] md:grid-cols-2" data-visit>
          <div className={`p-[clamp(24px,4vw,44px)] ${panel}`}>
            <p className={eyebrow}>Visit</p>
            <h2 className={h2}>開館時間</h2>
            <p className="mt-5 flex min-h-[1.6em] items-center gap-2.5 text-[14px]">
              {today && (
                <>
                  <span className={`size-2 rounded-full ${today.open ? "animate-pulse bg-[#7cc6b8]" : "bg-[#e0707a]"}`} />
                  {today.label}
                </>
              )}
            </p>
            <dl className="mt-6">
              {HOURS.map((h) => (
                <div key={h.d} className="flex justify-between gap-4 border-t border-[#ece5d8]/12 py-4 text-[14px]">
                  <dt className="opacity-60">{h.d}</dt>
                  <dd className="text-right">{h.h}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={`p-[clamp(24px,4vw,44px)] ${panel}`}>
            <p className={eyebrow}>Access</p>
            <h2 className={h2}>アクセス</h2>
            <p className="mt-5 leading-[2] opacity-80">
              東京都港区東雲坂 2-8-1
              <br />
              地下鉄「東雲坂」駅 3番出口から徒歩4分
            </p>
            <div className="relative mt-6 h-[160px] overflow-hidden rounded-[4px] bg-[#ece5d8]/5">
              <svg viewBox="0 0 400 160" className="absolute inset-0 h-full w-full">
                <path d="M0 110 L400 70" stroke="#ece5d8" strokeOpacity={0.15} strokeWidth={14} />
                <path d="M170 0 L210 160" stroke="#ece5d8" strokeOpacity={0.1} strokeWidth={10} />
                <path d="M80 104 C 140 60, 220 50, 262 58" stroke="#c9a86a" strokeWidth={2} strokeDasharray="4 6" fill="none" />
                <circle cx={80} cy={104} r={6} fill="#ece5d8" />
                <text x={60} y={134} fill="#ece5d8" fontSize={11} opacity={0.7}>3番出口</text>
              </svg>
              <span className="absolute top-[26%] left-[62%] grid size-9 place-items-center rounded-full bg-[#c9a86a] font-mincho text-[14px] font-bold text-[#0d0b0a] shadow-[0_0_0_8px_rgba(201,168,106,0.2)]">
                雲
              </span>
            </div>
          </div>
        </section>

        <section id="ticket" className="px-[7vw] py-[14vh]">
          <div className={`mx-auto grid max-w-[1000px] gap-10 p-[clamp(24px,4vw,48px)] md:grid-cols-[1.2fr_1fr] ${panel}`} data-ticket>
            <div>
              <p className={eyebrow}>Tickets</p>
              <h2 className={h2}>日時指定券</h2>
              <p className="mt-6 text-[13px] opacity-60">入場時間</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SLOTS.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setSlot(s);
                      setDone(false);
                    }}
                    className={`rounded-full border px-4 py-2 font-serif text-[15px] transition-colors ${slot === s ? "border-[#c9a86a] bg-[#c9a86a] text-[#0d0b0a]" : "border-[#ece5d8]/20 hover:border-[#c9a86a]"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <ul className="mt-8">
                {TICKETS.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-4 border-t border-[#ece5d8]/12 py-4">
                    <span>
                      {t.label}
                      <span className="ml-3 text-[13px] opacity-60">{t.price ? `¥${t.price.toLocaleString()}` : "無料"}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <button aria-label={`${t.label}を減らす`} onClick={() => change(t.id, -1)} disabled={!counts[t.id]} className="grid size-9 place-items-center rounded-full border border-[#ece5d8]/25 disabled:opacity-30">
                        −
                      </button>
                      <span className="w-5 text-center font-serif text-[20px] tabular-nums">{counts[t.id]}</span>
                      <button aria-label={`${t.label}を増やす`} onClick={() => change(t.id, 1)} disabled={counts[t.id] >= 8} className="grid size-9 place-items-center rounded-full border border-[#ece5d8]/25 disabled:opacity-30">
                        ＋
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 半券のような見た目の確認欄 */}
            <div className="relative flex flex-col rounded-[4px] bg-[#ece5d8] p-8 text-[#0d0b0a]">
              <span className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-[#0d0b0a]" />
              <span className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-[#0d0b0a]" />
              <p className="font-serif text-[13px] tracking-[0.2em] italic">ADMIT {people}</p>
              <p className="mt-3 font-mincho text-[20px] leading-[1.5] font-semibold">東雲 — 篠原透と夜明けの画家たち</p>
              <p className="mt-2 text-[13px] opacity-70">入場 {slot} から30分以内</p>
              <div className="my-6 border-t border-dashed border-[#0d0b0a]/30" />
              <p className="text-[12px] opacity-60">合計（税込）</p>
              <AnimatePresence mode="popLayout">
                <motion.strong key={total} className="font-serif text-[44px] tabular-nums" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }}>
                  ¥{total.toLocaleString()}
                </motion.strong>
              </AnimatePresence>
              <button
                disabled={!people}
                onClick={() => setDone(true)}
                className="mt-auto rounded-full bg-[#0d0b0a] py-4 text-[14px] font-bold text-[#ece5d8] transition-opacity disabled:opacity-30"
              >
                {done ? "✓ 仮押さえしました（デモ）" : people ? "このチケットを購入する" : "枚数を選んでください"}
              </button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Information</p>
          <h2 className={`${h2} mb-10`}>ご来館の前に</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#ece5d8]/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="text-[28px] text-[#c9a86a]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,88px)] leading-[1.5] font-semibold">
            まだ名前のない色に、
            <br />
            会いにきてください。
          </h2>
          <Magnetic>
            <a href="#ticket" className="block rounded-full border border-[#c9a86a] px-[40px] py-[20px] text-[15px] tracking-[0.1em] text-[#c9a86a] transition-colors hover:bg-[#c9a86a] hover:text-[#0d0b0a]">
              チケットを購入する
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の美術館です。作品・作家もすべて架空のものです。</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
