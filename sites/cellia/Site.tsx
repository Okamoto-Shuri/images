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
import { charsIn, countUp, fadeUp, horizontalScroll, scrubWords } from "@/lib/anim";
import { helixState } from "./state";
import Pulse from "./Pulse";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STAGES = [
  { n: "01", t: "読む", en: "Read your genome", body: "唾液ひとつで、約30億の塩基配列を解析。体質や、将来かかりやすい病気の傾向を、あなただけの設計図から読みとります。" },
  { n: "02", t: "測る", en: "Measure precisely", body: "全身MRI、心臓エコー、約320項目の血液検査。遺伝子の傾向に合わせて、見るべき場所を重点的に調べます。" },
  { n: "03", t: "伴走する", en: "Care continuously", body: "結果は専用アプリに届き、担当医が1年間フォロー。生活の小さな変化を、細胞のレベルから見守ります。" },
];

// 心電図1拍ぶんの形（幅200）。8拍つなげて、アニメーションで半分ずつ流す
const BEAT_SHAPE = "L60 50 L70 44 L80 50 L92 50 L98 58 L106 8 L114 72 L122 50 L140 50 L152 40 L166 50 L200 50";
const ECG_PATH =
  "M0 50 " +
  Array.from({ length: 8 }, (_, i) => BEAT_SHAPE.replace(/L(\d+) /g, (_m, x: string) => `L${Number(x) + i * 200} `)).join(" ");

const COURSES = [
  {
    id: "basic",
    name: "ベーシック",
    price: 48000,
    lead: "はじめての人間ドックに",
    items: ["血液検査 120項目", "腹部エコー", "胸部X線", "医師による結果説明"],
  },
  {
    id: "premium",
    name: "プレミアム",
    price: 138000,
    lead: "がん・心疾患を重点的に",
    items: ["血液検査 320項目", "全身MRI", "心臓エコー", "腫瘍マーカー 12種", "1年間のアプリフォロー"],
    hot: true,
  },
  {
    id: "genome",
    name: "ゲノム",
    price: 228000,
    lead: "設計図から、予防を組み立てる",
    items: ["プレミアムの全項目", "全ゲノム解析", "遺伝カウンセリング", "3年間のアプリフォロー"],
  },
];

const OPTIONS = [
  { id: "brain", name: "脳ドック（MRA）", price: 32000 },
  { id: "gastro", name: "胃カメラ（鎮静あり）", price: 22000 },
  { id: "colon", name: "大腸内視鏡", price: 36000 },
  { id: "sleep", name: "睡眠時無呼吸の検査", price: 18000 },
];

const FLOW = [
  { time: "8:30", t: "受付・着替え", b: "スマートフォンの QR コードで受付。問診はご自宅で済ませておけます。" },
  { time: "9:00", t: "採血・計測", b: "採血は1回だけ。身長・体重・体組成・血圧をまとめて測ります。" },
  { time: "9:40", t: "画像検査", b: "MRI とエコーは個室で。検査着のまま、移動は最小限です。" },
  { time: "11:30", t: "医師との面談", b: "その日に出た結果を、画像を見ながら担当医が説明します。" },
  { time: "12:00", t: "ランチ・お帰り", b: "管理栄養士監修のランチ付き。詳しい結果は7日後にアプリへ届きます。" },
];

const DOCTORS = [
  { name: "早瀬 周", kana: "Amane Hayase", role: "院長・内科／臨床遺伝専門医", body: "遺伝子と生活習慣の両面から、病気になる前の一手を考えます。", c: "from-[#5fd6c4] to-[#0f9f8f]" },
  { name: "水城 玲奈", kana: "Rena Mizuki", role: "放射線診断専門医", body: "全身 MRI の読影を担当。小さな影も、2人の医師で確認します。", c: "from-[#c7dcff] to-[#7cb8ff]" },
  { name: "久遠 拓海", kana: "Takumi Kuon", role: "消化器内視鏡専門医", body: "鎮静を使った、眠っている間に終わる内視鏡検査を行っています。", c: "from-[#ffc7b8] to-[#ff8a7a]" },
];

const TIMES = ["9:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"];
const WEEK = ["日", "月", "火", "水", "木", "金", "土"];

const FAQ = [
  { q: "ゲノム解析の結果は、保険の加入に影響しますか？", a: "結果はご本人にのみお伝えし、保険会社など第三者に提供することはありません。開示の範囲は受診前の同意書で選べます。" },
  { q: "健康保険は使えますか？", a: "予防目的の検査のため、自由診療となります。会社の健康保険組合の補助が使える場合があるので、事前にご確認ください。" },
  { q: "MRI が苦手です。", a: "開放型の MRI を導入しており、音楽を聴きながら検査を受けられます。ご不安な方は、事前に検査室の見学もできます。" },
  { q: "異常が見つかったらどうなりますか？", a: "その日のうちに担当医からご説明し、必要に応じて提携する大学病院へ紹介状をお書きします。" },
];

const eyebrow = "font-inter text-[12px] font-semibold tracking-[0.25em] text-[#0f9f8f] uppercase";
const h2 = "mt-4 text-[clamp(30px,4.4vw,64px)] leading-[1.35] font-bold tracking-[-0.01em]";
const panel = "rounded-[24px] border border-[#0d2b2e]/10 bg-white/70 backdrop-blur-[14px]";
const yen = (n: number) => `¥${n.toLocaleString()}`;

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [course, setCourse] = useState("premium");
  const [opts, setOpts] = useState<string[]>([]);
  const [bpm, setBpm] = useState(64);
  const [measured, setMeasured] = useState<number | null>(null);
  const [days, setDays] = useState<Date[]>([]);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState<string | null>(null);
  const [booked, setBooked] = useState(false);

  // 日付はサーバーとブラウザで食い違わないよう、マウント後に作る
  useEffect(() => {
    const today = new Date();
    setDays(Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i + 1)));
  }, []);

  // 表示する心拍数は、測った値（なければ 64）のまわりで少しだけ揺らす
  useEffect(() => {
    const base = measured ?? 64;
    const id = setInterval(() => setBpm(base - 2 + Math.floor(Math.random() * 5)), 1400);
    return () => clearInterval(id);
  }, [measured]);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.2, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.8 });

      scrubWords(q("[data-lead]"));

      // 1つ目のステージが画面中央でらせん、2つ目でほどけ、3つ目で細胞の群れになる
      helixState.morph = 0;
      const stages = gsap.utils.toArray<HTMLElement>("[data-stage]");
      ScrollTrigger.create({
        trigger: stages[0],
        start: "center center",
        endTrigger: stages[stages.length - 1],
        end: "center center",
        onUpdate: (self) => (helixState.morph = self.progress * 2),
        onLeave: () => (helixState.morph = 2),
        onLeaveBack: () => (helixState.morph = 0),
      });
      stages.forEach((el) => {
        gsap.from(el.querySelectorAll("[data-stage-inner] > *"), {
          opacity: 0,
          y: 30,
          stagger: 0.1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 60%", end: "bottom 40%", toggleActions: "play reverse play reverse" },
        });
      });

      // 心電図は左から描かれるように現れる
      gsap.from("[data-ecg]", {
        clipPath: "inset(0 100% 0 0)",
        duration: 1.8,
        ease: "power2.inOut",
        scrollTrigger: { trigger: "[data-vitals]", start: "top 70%" },
      });
      countUp(q("[data-vitals]"));
      fadeUp("[data-stat]", q("[data-vitals]"), { stagger: 0.1 });

      fadeUp("[data-course]", q("[data-courses]"), { stagger: 0.1 });

      horizontalScroll(q("[data-flow]"), q("[data-flow-track]"));

      fadeUp("[data-doctor]", q("[data-doctors]"), { stagger: 0.12 });
      fadeUp("[data-booking] > *", q("[data-booking]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const current = COURSES.find((c) => c.id === course)!;
  const total = current.price + OPTIONS.filter((o) => opts.includes(o.id)).reduce((s, o) => s + o.price, 0);
  const toggleOpt = (id: string) => setOpts((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  const isFull = (d: Date, ti: number) => (d.getDate() * 3 + ti) % 5 === 0;
  const picked = days[day];

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="cellia" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#0d2b2e]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <span className="flex w-fit items-center gap-2.5 rounded-full border border-[#0f9f8f]/30 bg-white/60 px-4 py-2 text-[12px] tracking-[0.1em] text-[#0f766e] backdrop-blur-[8px]">
            <i className="relative flex size-2">
              <i className="absolute inset-0 animate-ping rounded-full bg-[#14b8a6]" />
              <i className="relative size-2 rounded-full bg-[#14b8a6]" />
            </i>
            CELLIA CLINIC · 予防医療とゲノム検査
          </span>
          <h1 className="text-[clamp(44px,7.6vw,132px)] leading-[1.2] font-bold tracking-[-0.03em]" data-title data-intro>
            いのちの設計図を、
            <br />
            <span className="text-[#0f9f8f]">読みとく。</span>
          </h1>
          <div className="flex max-w-[520px] flex-col gap-8 text-[16px] leading-[1.9] text-[#0d2b2e]/75" data-hero-sub>
            <p>遺伝子と精密検査で、病気になる前にできることを。東京・丸の内の予防医療クリニックです。</p>
            <div className="flex flex-wrap items-center gap-5">
              <Magnetic>
                <a href="#booking" className="block rounded-full bg-[#0d2b2e] px-[34px] py-[18px] font-bold text-white shadow-[0_14px_40px_rgba(13,43,46,0.25)]">
                  検診を予約する
                </a>
              </Magnetic>
              <a href="#courses" className="text-[14px] font-bold text-[#0f766e] underline decoration-[#0f9f8f]/40 underline-offset-8">
                コースと料金を見る
              </a>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[18vh]">
          <p className="max-w-[1000px] text-[clamp(22px,2.8vw,40px)] leading-[1.8] font-bold" data-lead>
            わたしたちの体は、約37兆個の細胞でできています。そのひとつひとつに、同じ設計図が収められている。CELLIA は、その設計図を読むところから、あなたの予防を始めます。
          </p>
        </section>

        {STAGES.map((st, i) => (
          <section key={st.n} className={`flex min-h-svh items-center px-[7vw] ${i === 1 ? "justify-end" : ""}`} data-stage>
            <div className={`max-w-[480px] p-9 ${panel}`} data-stage-inner>
              <span className="font-mono text-[13px] text-[#0f9f8f]">STEP {st.n}</span>
              <h2 className="my-2 text-[clamp(44px,5.4vw,84px)] font-bold">{st.t}</h2>
              <p className="mb-5 font-inter text-[14px] tracking-[0.15em] text-[#0f9f8f] uppercase">{st.en}</p>
              <p className="leading-[1.9] text-[#0d2b2e]/75">{st.body}</p>
            </div>
          </section>
        ))}

        <section className="px-[7vw] py-[14vh]" data-vitals>
          <div className={`overflow-hidden p-[clamp(20px,4vw,48px)] ${panel}`}>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className={eyebrow}>Live vitals</p>
                <h2 className={h2}>数字の奥にある、からだの声を。</h2>
              </div>
              <div className="flex items-baseline gap-2 font-mono text-[#ff6b5b]">
                <span className="size-2.5 animate-ping rounded-full bg-[#ff6b5b]" />
                <AnimatePresence mode="popLayout">
                  <motion.strong
                    key={bpm}
                    className="text-[56px] leading-none tabular-nums"
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -12, opacity: 0 }}
                  >
                    {bpm}
                  </motion.strong>
                </AnimatePresence>
                <span className="text-[13px]">bpm</span>
              </div>
            </div>
            <div
              className="relative mt-8 h-[120px] overflow-hidden border-y border-dashed border-[#0d2b2e]/10 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]"
              data-ecg
            >
              <svg viewBox="0 0 1600 80" preserveAspectRatio="none" className="absolute inset-y-0 left-0 h-full w-[200%] animate-ecg" style={{ animationDuration: `${(4 * 60) / (measured ?? 64)}s` }}>
                <path d={ECG_PATH} fill="none" stroke="#ff6b5b" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <Pulse onBpm={setMeasured} />
            <div className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-8">
              {[
                { to: "320", unit: "項目", l: "1日で調べる検査項目" },
                { to: "7", unit: "日", l: "詳しい結果がアプリに届くまで" },
                { to: "48000", unit: "人", l: "これまでの受診者数" },
                { to: "98.2", dec: "1", unit: "%", l: "「また受けたい」と答えた方" },
              ].map((s) => (
                <div key={s.l} className="border-t border-[#0d2b2e]/15 pt-5" data-stat>
                  <strong className="font-inter text-[clamp(40px,4.4vw,64px)] leading-none font-bold tracking-[-0.03em] text-[#0f766e] tabular-nums">
                    <span data-to={s.to} data-dec={s.dec}>
                      0
                    </span>
                    <small className="ml-1 font-jp text-[0.35em] text-[#0d2b2e]">{s.unit}</small>
                  </strong>
                  <p className="mt-3 text-[13px] text-[#0d2b2e]/65">{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="courses" className="px-[7vw] py-[14vh]" data-courses>
          <p className={eyebrow}>Courses</p>
          <h2 className={`${h2} mb-12`}>あなたに合わせて、組み立てる。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
            {COURSES.map((c) => {
              const on = c.id === course;
              return (
                <motion.button
                  key={c.id}
                  onClick={() => setCourse(c.id)}
                  aria-pressed={on}
                  className={`relative flex flex-col gap-2 p-8 text-left transition-colors duration-300 ${panel} ${on ? "border-[#0f9f8f] bg-white/95 shadow-[0_20px_60px_rgba(15,159,143,0.18)]" : ""}`}
                  whileHover={{ y: -6 }}
                  data-course
                >
                  {c.hot && <span className="absolute -top-3 left-8 rounded-full bg-[#ff6b5b] px-3 py-1 text-[12px] font-bold text-white">いちばん人気</span>}
                  <span className="flex items-center justify-between">
                    <span className="text-[20px] font-bold">{c.name}</span>
                    <span className={`grid size-6 place-items-center rounded-full border-2 transition-colors ${on ? "border-[#0f9f8f] bg-[#0f9f8f]" : "border-[#0d2b2e]/20"}`}>
                      {on && <motion.span layoutId="course-dot" className="size-2 rounded-full bg-white" />}
                    </span>
                  </span>
                  <span className="text-[13px] text-[#0d2b2e]/60">{c.lead}</span>
                  <span className="mt-2 font-inter text-[36px] font-bold tracking-[-0.02em]">{yen(c.price)}</span>
                  <ul className="mt-4 flex flex-col gap-2 border-t border-[#0d2b2e]/10 pt-5 text-[14px]">
                    {c.items.map((x) => (
                      <li key={x}>
                        <span className="mr-2 text-[#0f9f8f]">＋</span>
                        {x}
                      </li>
                    ))}
                  </ul>
                </motion.button>
              );
            })}
          </div>

          <div className={`mt-6 grid gap-8 p-8 lg:grid-cols-[1fr_auto] lg:items-end ${panel}`} data-course>
            <div>
              <p className="text-[14px] font-bold">オプション検査を追加</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {OPTIONS.map((o) => {
                  const on = opts.includes(o.id);
                  return (
                    <motion.button
                      key={o.id}
                      onClick={() => toggleOpt(o.id)}
                      aria-pressed={on}
                      whileTap={{ scale: 0.95 }}
                      className={`rounded-full border px-4 py-2.5 text-[13px] transition-colors duration-300 ${on ? "border-[#0f9f8f] bg-[#0f9f8f] text-white" : "border-[#0d2b2e]/15 bg-white/60"}`}
                    >
                      {on ? "✓ " : "＋ "}
                      {o.name}
                      <span className="ml-2 opacity-70">{yen(o.price)}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
            <div className="lg:text-right">
              <p className="text-[13px] text-[#0d2b2e]/60">{current.name}コース · 合計（税込）</p>
              <AnimatePresence mode="popLayout">
                <motion.strong
                  key={total}
                  className="block font-inter text-[clamp(40px,4vw,56px)] font-bold tracking-[-0.03em] text-[#0f766e] tabular-nums"
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -20, opacity: 0 }}
                >
                  {yen(total)}
                </motion.strong>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="overflow-hidden" data-flow>
          <div className="flex h-svh w-max items-center gap-6 px-[7vw]" data-flow-track>
            <div className="w-[min(80vw,420px)] shrink-0 pr-10">
              <p className={eyebrow}>A day at Cellia</p>
              <h2 className={h2}>
                検診の日は、
                <br />
                半日で終わります。
              </h2>
              <p className="mt-6 text-[14px] text-[#0d2b2e]/60">→ スクロールで進みます</p>
            </div>
            {FLOW.map((f, i) => (
              <article key={f.t} className={`flex h-[min(56vh,420px)] w-[min(78vw,340px)] shrink-0 flex-col p-8 ${panel}`}>
                <span className="font-mono text-[13px] text-[#0f9f8f]">{String(i + 1).padStart(2, "0")} / {String(FLOW.length).padStart(2, "0")}</span>
                <strong className="mt-auto font-inter text-[64px] leading-none font-bold tracking-[-0.03em] text-[#0f766e]">{f.time}</strong>
                <h3 className="mt-5 text-[22px] font-bold">{f.t}</h3>
                <p className="mt-3 text-[14px] leading-[1.9] text-[#0d2b2e]/70">{f.b}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-doctors>
          <p className={eyebrow}>Doctors</p>
          <h2 className={`${h2} mb-12`}>専門医が、チームで診ます。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
            {DOCTORS.map((d) => (
              <motion.article key={d.name} className={`group flex flex-col gap-4 p-8 ${panel}`} whileHover={{ y: -8 }} data-doctor>
                <div className={`grid size-20 place-items-center rounded-full bg-linear-to-br ${d.c} text-[26px] font-bold text-white transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6`}>
                  {d.name[0]}
                </div>
                <div>
                  <h3 className="text-[22px] font-bold">{d.name}</h3>
                  <p className="font-inter text-[12px] tracking-[0.15em] text-[#0d2b2e]/50 uppercase">{d.kana}</p>
                </div>
                <p className="text-[13px] font-bold text-[#0f766e]">{d.role}</p>
                <p className="text-[14px] leading-[1.9] text-[#0d2b2e]/70">{d.body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section id="booking" className="px-[7vw] py-[14vh]">
          <div className={`mx-auto grid max-w-[1100px] gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1.4fr_1fr] ${panel}`} data-booking>
            <div>
              <p className={eyebrow}>Booking</p>
              <h2 className={h2}>空いている日時を選ぶ</h2>
              <div className="mt-8 grid grid-cols-7 gap-1.5">
                {Array.from({ length: 7 }, (_, i) => {
                  const d = days[i];
                  const on = i === day;
                  return (
                    <button
                      key={i}
                      disabled={!d}
                      onClick={() => {
                        setDay(i);
                        setTime(null);
                        setBooked(false);
                      }}
                      className={`relative flex h-[72px] flex-col items-center justify-center rounded-2xl text-[12px] ${on ? "text-white" : "bg-white/60"}`}
                    >
                      {on && <motion.span layoutId="day-pill" className="absolute inset-0 rounded-2xl bg-[#0d2b2e]" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                      {d && (
                        <>
                          <span className={`relative ${d.getDay() === 0 ? "text-[#ff6b5b]" : ""}`}>{WEEK[d.getDay()]}</span>
                          <span className="relative font-inter text-[20px] font-bold">{d.getDate()}</span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
                {TIMES.map((t, ti) => {
                  const full = picked ? isFull(picked, ti) : false;
                  const on = time === t;
                  return (
                    <button
                      key={t}
                      disabled={full || !picked}
                      onClick={() => {
                        setTime(t);
                        setBooked(false);
                      }}
                      className={`rounded-xl border py-3 font-inter text-[14px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-35 ${on ? "border-[#0f9f8f] bg-[#0f9f8f] text-white" : "border-[#0d2b2e]/12 bg-white/60 hover:border-[#0f9f8f]"}`}
                    >
                      {full ? "満" : t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-4 rounded-[20px] bg-[#0d2b2e] p-8 text-white">
              <p className="font-inter text-[12px] tracking-[0.25em] text-[#5fd6c4] uppercase">Summary</p>
              <dl className="flex flex-col gap-3 text-[14px]">
                {[
                  ["コース", `${current.name}${opts.length ? ` ＋ オプション${opts.length}件` : ""}`],
                  ["日付", picked ? `${picked.getMonth() + 1}月${picked.getDate()}日（${WEEK[picked.getDay()]}）` : "—"],
                  ["時間", time ?? "未選択"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-white/10 pb-3">
                    <dt className="text-white/55">{k}</dt>
                    <dd className="text-right font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-auto font-inter text-[32px] font-bold tracking-[-0.02em] tabular-nums">{yen(total)}</p>
              <AnimatePresence mode="wait">
                {booked ? (
                  <motion.p
                    key="done"
                    className="rounded-xl bg-[#5fd6c4]/15 p-4 text-[14px] leading-[1.8] text-[#a7f3e4]"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    ✓ 仮予約を受け付けました。問診票のご案内をメールでお送りします（デモのため送信はされません）。
                  </motion.p>
                ) : (
                  <motion.button
                    key="btn"
                    disabled={!time}
                    onClick={() => setBooked(true)}
                    className="rounded-xl bg-[#ff6b5b] py-4 font-bold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                    whileTap={{ scale: 0.97 }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {time ? "この日時で仮予約する" : "時間を選んでください"}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>受診の前に、よく聞かれること</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#0d2b2e]/15 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] text-[#0d2b2e]/70"
            iconClass="text-[28px] text-[#0f9f8f]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,92px)] leading-[1.3] font-bold">
            病気を治す前に、
            <br />
            <span className="text-[#0f9f8f]">病気にならない選択を。</span>
          </h2>
          <Magnetic>
            <a href="#booking" className="block rounded-full bg-[#0d2b2e] px-[40px] py-[20px] font-bold text-white shadow-[0_14px_40px_rgba(13,43,46,0.25)]">
              検診を予約する
            </a>
          </Magnetic>
          <p className="text-[12px] text-[#0d2b2e]/50">※ 架空のクリニックです。医療情報として参照しないでください。</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
