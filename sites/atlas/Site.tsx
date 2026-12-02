"use client";

import { useRef, useState, type FormEvent } from "react";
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
import { atlasState } from "./state";
import DayClock from "./DayClock";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STEPS = [
  { n: "01", t: "基礎を固める", en: "Learn", body: "1本15分のオンライン講義で、通勤中や昼休みに。わからないところは、現役の講師にチャットで何度でも質問できます。" },
  { n: "02", t: "手を動かす", en: "Practice", body: "実在の企業から預かったデータや課題に取り組みます。講師が1つずつコードレビューとフィードバックを返します。" },
  { n: "03", t: "仲間と深める", en: "Discuss", body: "週に1度、少人数のオンラインゼミへ。業界も年齢も違う仲間との議論が、学びをいちばん遠くまで運んでくれます。" },
];

const COURSES = [
  {
    id: "data",
    label: "データ分析",
    months: 6,
    price: 528000,
    lead: "SQL と Python で、会議で使える分析を。",
    weeks: [
      { q: "1〜4週 · SQL でデータを取り出す", a: "SELECT から JOIN、ウィンドウ関数まで。社内データベースから、欲しい数字を自分で引けるようになります。" },
      { q: "5〜12週 · Python で分析する", a: "pandas での集計、可視化、統計的検定。A/B テストの結果を正しく読む方法を学びます。" },
      { q: "13〜20週 · 予測モデルをつくる", a: "回帰と決定木から始め、需要予測や解約予測のモデルを実データで作ります。" },
      { q: "21〜24週 · 卒業制作", a: "自分の職場の課題をテーマに、分析から提案までをまとめて発表します。" },
    ],
  },
  {
    id: "ux",
    label: "UXデザイン",
    months: 5,
    price: 462000,
    lead: "調べて、描いて、確かめるデザインの型。",
    weeks: [
      { q: "1〜4週 · ユーザーを知る", a: "インタビューの設計と実施、発話の分析。思い込みではなく事実から始める方法を身につけます。" },
      { q: "5〜10週 · 画面を描く", a: "Figma でのワイヤーフレームからプロトタイプまで。情報設計とタイポグラフィの基礎も学びます。" },
      { q: "11〜16週 · 確かめて直す", a: "ユーザーテストを3回まわし、数字と観察の両方から改善します。" },
      { q: "17〜20週 · 卒業制作", a: "実在のサービスの改善案を、調査からプロトタイプまで仕上げて発表します。" },
    ],
  },
  {
    id: "biz",
    label: "事業開発",
    months: 4,
    price: 396000,
    lead: "新しい事業を、机上の空論で終わらせない。",
    weeks: [
      { q: "1〜4週 · 市場を読む", a: "市場規模の推定、競合分析、顧客の課題の見つけ方を学びます。" },
      { q: "5〜8週 · 小さく試す", a: "LP とインタビューで需要を確かめる方法。1週間で仮説を検証するサイクルを回します。" },
      { q: "9〜14週 · 数字で語る", a: "事業計画と収支モデル。経営会議で通る資料の構成を、講師と一緒に作ります。" },
      { q: "15〜16週 · 最終ピッチ", a: "現役の投資家と事業責任者の前でプレゼンし、講評を受けます。" },
    ],
  },
  {
    id: "ai",
    label: "生成AI活用",
    months: 3,
    price: 298000,
    lead: "毎日の仕事に、AI を正しく組み込む。",
    weeks: [
      { q: "1〜3週 · しくみを知る", a: "大規模言語モデルが得意なこと、苦手なこと。間違いやすい場面の見分け方を学びます。" },
      { q: "4〜7週 · 業務に組み込む", a: "議事録、資料作成、問い合わせ対応。自分の業務の手順を AI 前提で組み直します。" },
      { q: "8〜10週 · 小さなツールを作る", a: "ノーコードと API を使い、チームで使える業務ツールを1つ作ります。" },
      { q: "11〜12週 · 社内に広める", a: "ガイドラインの作り方と、社内勉強会の開き方を学びます。" },
    ],
  },
];

// x, y は道（viewBox 1000×400 の path）の節目の位置を % にしたもの。点がちょうど線の上に乗る
const ROADMAP = [
  { m: "1ヶ月目", t: "学ぶ習慣ができる", x: 4, y: 85 },
  { m: "2ヶ月目", t: "初めての課題を提出", x: 38, y: 40 },
  { m: "4ヶ月目", t: "職場で小さく使ってみる", x: 68, y: 55 },
  { m: "6ヶ月目", t: "卒業制作を発表", x: 96, y: 20 },
];
const ROAD = "M40 340 C 220 340, 220 120, 380 160 S 560 330, 680 220 S 860 60, 960 80";

const VOICES = [
  { who: "32歳 · メーカー営業", body: "Excel で1日かかっていた集計が、SQL で5分に。いまは部署の数字を見る係です。" },
  { who: "28歳 · 看護師 → UXデザイナー", body: "患者さんの話を聞いてきた経験が、ユーザー調査でいちばん役に立ちました。" },
  { who: "41歳 · 経営企画", body: "ゼミの仲間とは、卒業後も毎月勉強会を続けています。学びに年齢は関係ないと実感しました。" },
  { who: "35歳 · 人事", body: "子どもが寝た後の30分だけで続けられた。講義が短いのが本当に助かりました。" },
  { who: "26歳 · SaaS カスタマーサクセス", body: "解約予測のモデルを作ったら、チームの動き方が変わりました。" },
];

const FAQ = [
  { q: "プログラミングの経験がなくても大丈夫ですか？", a: "受講生の約7割が未経験から始めています。最初の2週間は、パソコンの環境づくりから講師が伴走します。" },
  { q: "1週間にどれくらい時間が必要ですか？", a: "目安は週に8〜10時間です。平日に1日1時間、週末に3〜4時間という方が多いです。" },
  { q: "教育訓練給付金の対象ですか？", a: "4つのコースすべてが専門実践教育訓練給付金の対象です。条件を満たすと、受講料の最大70%が支給されます。" },
  { q: "途中で忙しくなったら？", a: "最大3ヶ月まで、無料で受講を一時停止できます。次の期のゼミに合流することも可能です。" },
];

const eyebrow = "font-syne text-[12px] font-bold tracking-[0.3em] text-[#ffd166] uppercase";
const h2 = "mt-4 text-[clamp(30px,4.4vw,64px)] leading-[1.35] font-bold tracking-[-0.01em]";
const panel = "rounded-[20px] border border-[#f5efe0]/12 bg-[#0c1633]/70 backdrop-blur-[12px]";
const input = "w-full rounded-xl border border-[#f5efe0]/15 bg-[#0c1633]/60 px-4 py-3.5 text-[15px] outline-none transition-colors focus:border-[#ffd166]";
const yen = (n: number) => `¥${Math.round(n).toLocaleString()}`;

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(COURSES[0].id);
  const [split, setSplit] = useState(false);
  const [grant, setGrant] = useState(true);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.2, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.8 });

      // 3つのステップを通過するあいだに、ページが1枚ずつめくれていく
      atlasState.flip = 0;
      atlasState.grow = 0;
      atlasState.away = 0;
      atlasState.rise = 0;
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]");
      ScrollTrigger.create({
        trigger: steps[0],
        start: "top center",
        endTrigger: steps[steps.length - 1],
        end: "bottom center",
        onUpdate: (self) => (atlasState.flip = self.progress),
        onLeave: () => (atlasState.flip = 1),
        onLeaveBack: () => (atlasState.flip = 0),
      });
      steps.forEach((el) => {
        gsap.from(el.querySelectorAll("[data-step-inner] > *"), {
          opacity: 0,
          x: -40,
          stagger: 0.1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 60%", end: "bottom 40%", toggleActions: "play reverse play reverse" },
        });
      });

      // 本から知識のノードが広がる
      ScrollTrigger.create({
        trigger: "[data-grow]",
        start: "top 70%",
        end: "bottom 60%",
        onUpdate: (self) => (atlasState.grow = self.progress),
        onLeave: () => (atlasState.grow = 1),
        onLeaveBack: () => (atlasState.grow = 0),
      });
      scrubWords(q("[data-grow-text]"));
      ScrollTrigger.create({
        trigger: "[data-courses]",
        start: "top 60%",
        end: "top top",
        onUpdate: (self) => (atlasState.away = self.progress),
        onLeave: () => (atlasState.away = 1),
        onLeaveBack: () => (atlasState.away = 0),
      });

      // 奥へ退いたあと、実績から最後のセクションにかけて樹が大樹へ育っていく
      ScrollTrigger.create({
        trigger: "[data-stats]",
        start: "top 80%",
        endTrigger: "[data-finale]",
        end: "top 40%",
        onUpdate: (self) => (atlasState.rise = self.progress),
        onLeave: () => (atlasState.rise = 1),
        onLeaveBack: () => (atlasState.rise = 0),
      });

      fadeUp("[data-course]", q("[data-courses]"), { stagger: 0.08 });

      // ロードマップの道が、スクロールに合わせて描かれる
      // path は pathLength=1 なので、長さを測らずに 1→0 で描ける（スマホで非表示のときも安全）
      gsap.fromTo("[data-road]", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: "[data-roadmap]", start: "top 70%", end: "bottom 60%", scrub: true } });
      gsap.utils.toArray<HTMLElement>("[data-mile]").forEach((el, i) => {
        gsap.from(el, { opacity: 0, y: 30, duration: 0.8, scrollTrigger: { trigger: "[data-roadmap]", start: `top+=${i * 90} 60%`, toggleActions: "play none none reverse" } });
      });

      countUp(q("[data-stats]"));
      fadeUp("[data-stat]", q("[data-stats]"), { stagger: 0.1 });
      fadeUp("[data-price] > *", q("[data-price]"), { stagger: 0.1 });
      fadeUp("[data-form] > *", q("[data-form]"), { stagger: 0.08 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const current = COURSES.find((c) => c.id === tab)!;
  const net = current.price * (grant ? 0.3 : 1);
  const shown = split ? net / 24 : net;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next: Record<string, string> = {};
    if (!String(fd.get("name")).trim()) next.name = "お名前を入力してください";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fd.get("email")))) next.email = "メールアドレスの形式を確認してください";
    if (!fd.get("course")) next.course = "気になるコースを選んでください";
    setErrors(next);
    if (!Object.keys(next).length) setSent(true);
  };

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="atlas" />
      <main ref={root} className="relative z-1 font-jp text-[#f5efe0]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className="font-syne text-[13px] font-bold tracking-[0.35em] text-[#ffd166]">ATLAS SCHOOL</p>
          <h1 className="text-[clamp(48px,8vw,140px)] leading-[1.2] font-bold tracking-[-0.03em]" data-title data-intro>
            学びなおしを、
            <br />
            <span className="text-[#ffd166]">地図にする。</span>
          </h1>
          <div className="flex max-w-[520px] flex-col gap-8 text-[16px] leading-[1.9] opacity-85" data-hero-sub>
            <p>働きながら通う、社会人のためのオンラインスクール。データ、デザイン、事業開発、生成AI を、実務で使える深さまで。</p>
            <div className="flex flex-wrap items-center gap-5">
              <Magnetic>
                <a href="#counseling" className="block rounded-full bg-[#ffd166] px-[34px] py-[18px] font-bold text-[#0c1633] shadow-[0_10px_40px_rgba(255,209,102,0.35)]">
                  無料カウンセリング
                </a>
              </Magnetic>
              <a href="#courses" className="text-[14px] font-bold underline decoration-[#ffd166]/50 underline-offset-8">
                コースを見る
              </a>
            </div>
          </div>
        </section>

        {STEPS.map((s) => (
          <section key={s.n} className="flex min-h-svh items-center px-[7vw]" data-step>
            <div className={`max-w-[480px] p-9 ${panel}`} data-step-inner>
              <span className="font-syne text-[13px] font-bold text-[#ffd166]">STEP {s.n}</span>
              <h2 className="my-2 text-[clamp(40px,5vw,76px)] font-bold">{s.t}</h2>
              <p className="mb-5 font-syne text-[14px] tracking-[0.2em] text-[#8fb0ff] uppercase">{s.en}</p>
              <p className="leading-[1.9] opacity-80">{s.body}</p>
            </div>
          </section>
        ))}

        <section className="flex min-h-[150svh] items-center px-[7vw]" data-grow>
          <p className="max-w-[640px] text-[clamp(24px,3vw,44px)] leading-[1.7] font-bold" data-grow-text>
            点で覚えた知識は、すぐに忘れてしまう。でも、ほかの知識とつながった瞬間、それは線になり、やがてあなただけの地図になる。
          </p>
        </section>

        <section id="courses" className="px-[7vw] py-[14vh]" data-courses>
          <p className={eyebrow}>Courses</p>
          <h2 className={`${h2} mb-10`}>4つのコースから選ぶ</h2>
          <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-2xl bg-[#f5efe0]/8 p-1" data-course>
            {COURSES.map((c) => (
              <button
                key={c.id}
                onClick={() => setTab(c.id)}
                className={`relative rounded-xl px-5 py-3 text-[14px] font-bold transition-colors ${tab === c.id ? "text-[#0c1633]" : "text-[#f5efe0]/70"}`}
              >
                {tab === c.id && <motion.span layoutId="atlas-tab" className="absolute inset-0 rounded-xl bg-[#ffd166]" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                <span className="relative">{c.label}</span>
              </button>
            ))}
          </div>
          {/* fadeUp は外側の div に掛ける。motion.div に掛けると initial の opacity: 0 を終点として覚え、見えないままになる */}
          <div data-course>
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                className={`mt-6 grid gap-10 p-[clamp(20px,4vw,44px)] lg:grid-cols-[0.8fr_1.2fr] ${panel}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.3 }}
              >
                <div>
                  <h3 className="text-[clamp(28px,3vw,40px)] font-bold">{current.label}コース</h3>
                  <p className="mt-3 leading-[1.9] opacity-80">{current.lead}</p>
                  <dl className="mt-8 grid grid-cols-2 gap-4">
                    <div className="rounded-xl bg-[#f5efe0]/6 p-4">
                      <dt className="text-[12px] opacity-60">期間</dt>
                      <dd className="font-syne text-[32px] font-bold text-[#ffd166]">
                        {current.months}
                        <small className="ml-1 font-jp text-[13px]">ヶ月</small>
                      </dd>
                    </div>
                    <div className="rounded-xl bg-[#f5efe0]/6 p-4">
                      <dt className="text-[12px] opacity-60">受講料（税込）</dt>
                      <dd className="font-syne text-[26px] leading-[1.5] font-bold">{yen(current.price)}</dd>
                    </div>
                  </dl>
                </div>
                <Accordion
                  items={current.weeks}
                  itemClass="border-t border-[#f5efe0]/12 last:border-b"
                  buttonClass="py-5 text-[16px] font-bold"
                  bodyClass="pb-6 text-[14px] leading-[1.9] opacity-75"
                  iconClass="text-[24px] text-[#ffd166]"
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <DayClock courses={COURSES} />

        <section className="px-[7vw] py-[14vh]" data-roadmap>
          <p className={eyebrow}>Roadmap</p>
          <h2 className={h2}>6ヶ月後の、あなたへの道のり</h2>
          {/* スマホでは曲線だと文字が重なるので、縦の一覧にする */}
          <ol className="mt-10 flex flex-col gap-6 border-l-2 border-[#ffd166] pl-6 md:hidden">
            {ROADMAP.map((r) => (
              <li key={r.m} className="relative">
                <span className="absolute top-1 -left-[33px] size-4 rounded-full border-4 border-[#0c1633] bg-[#ffd166]" />
                <p className="font-syne text-[12px] font-bold tracking-[0.15em] text-[#ffd166]">{r.m}</p>
                <p className="mt-1 font-bold">{r.t}</p>
              </li>
            ))}
          </ol>
          <div className="relative mt-12 h-[420px] max-md:hidden">
            <svg viewBox="0 0 1000 400" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
              <path d={ROAD} fill="none" stroke="#f5efe0" strokeOpacity={0.12} strokeWidth={2} strokeDasharray="6 8" vectorEffect="non-scaling-stroke" />
              <path data-road d={ROAD} pathLength={1} strokeDasharray="1 1" fill="none" stroke="#ffd166" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {ROADMAP.map((r, i) => {
              const last = i === ROADMAP.length - 1;
              // 線より上にある節目は文字を上に、下にある節目は下に置く
              const above = r.y > 50;
              return (
                <div key={r.m} className="absolute" style={{ left: `${r.x}%`, top: `${r.y}%` }} data-mile>
                  <span className="absolute -top-2 -left-2 block size-4 rounded-full border-4 border-[#0c1633] bg-[#ffd166] shadow-[0_0_20px_#ffd166]" />
                  <div
                    className={`absolute w-max max-w-[min(34vw,210px)] rounded-lg bg-[#0c1633]/85 px-2.5 py-1.5 ${last ? "right-0 text-right" : "-left-2"} ${above ? "bottom-5" : "top-5"}`}
                  >
                    <p className="font-syne text-[12px] font-bold tracking-[0.15em] text-[#ffd166]">{r.m}</p>
                    <p className="mt-1 text-[clamp(12px,1.3vw,17px)] font-bold">{r.t}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-8 px-[7vw] py-[10vh]" data-stats>
          {[
            { to: "12400", unit: "人", l: "これまでの受講生" },
            { to: "92", unit: "%", l: "最後まで学びきった人の割合" },
            { to: "68", unit: "%", l: "修了後1年以内に転職・昇進・異動" },
          ].map((s) => (
            <div key={s.l} className="border-t border-[#f5efe0]/20 pt-6" data-stat>
              <strong className="font-syne text-[clamp(48px,6vw,88px)] leading-none font-bold text-[#ffd166] tabular-nums">
                <span data-to={s.to}>0</span>
                <small className="ml-1 font-jp text-[0.35em] text-[#f5efe0]">{s.unit}</small>
              </strong>
              <p className="mt-3 text-[14px] opacity-70">{s.l}</p>
            </div>
          ))}
        </section>

        <section className="overflow-hidden py-[12vh]">
          <p className={`${eyebrow} px-[7vw]`}>Voices</p>
          <div className="mt-8 flex w-max animate-marquee gap-5 hover:[animation-play-state:paused]">
            {[...VOICES, ...VOICES].map((v, i) => (
              <figure key={i} className={`w-[min(80vw,360px)] shrink-0 p-7 ${panel}`}>
                <blockquote className="leading-[1.9]">「{v.body}」</blockquote>
                <figcaption className="mt-5 text-[13px] text-[#ffd166]">{v.who}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]">
          <div className={`mx-auto grid max-w-[1000px] gap-10 p-[clamp(20px,4vw,48px)] md:grid-cols-2 md:items-center ${panel}`} data-price>
            <div>
              <p className={eyebrow}>Price</p>
              <h2 className={h2}>給付金で、受講料の最大70%が戻ります。</h2>
              <p className="mt-4 text-[14px] leading-[1.9] opacity-70">いま選んでいるのは「{current.label}コース」です。上のタブで切り替えられます。</p>
            </div>
            <div className="flex flex-col gap-4">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#f5efe0]/6 p-4">
                <span className="text-[14px]">教育訓練給付金を使う</span>
                <button
                  role="switch"
                  aria-checked={grant}
                  onClick={() => setGrant(!grant)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${grant ? "bg-[#ffd166]" : "bg-[#f5efe0]/20"}`}
                >
                  <motion.span layout className={`absolute top-1 size-5 rounded-full bg-[#0c1633] ${grant ? "right-1" : "left-1"}`} transition={{ type: "spring", stiffness: 500, damping: 30 }} />
                </button>
              </label>
              <div className="grid grid-cols-2 rounded-xl bg-[#f5efe0]/6 p-1 text-[13px]">
                {["一括払い", "分割 24回"].map((l, i) => (
                  <button key={l} onClick={() => setSplit(i === 1)} className={`relative rounded-lg py-2.5 ${split === (i === 1) ? "text-[#0c1633]" : "opacity-70"}`}>
                    {split === (i === 1) && <motion.span layoutId="atlas-pay" className="absolute inset-0 rounded-lg bg-[#f5efe0]" />}
                    <span className="relative font-bold">{l}</span>
                  </button>
                ))}
              </div>
              <div className="pt-2">
                <p className="text-[12px] opacity-60">実質負担額{split ? "（月々）" : ""}</p>
                <AnimatePresence mode="popLayout">
                  <motion.strong
                    key={`${tab}-${split}-${grant}`}
                    className="block font-syne text-[clamp(40px,5vw,60px)] font-bold text-[#ffd166] tabular-nums"
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -20, opacity: 0 }}
                  >
                    {yen(shown)}
                  </motion.strong>
                </AnimatePresence>
                {grant && <p className="text-[12px] opacity-60">定価 {yen(current.price)} から、給付金 {yen(current.price * 0.7)} を差し引いた金額</p>}
              </div>
            </div>
          </div>
        </section>

        <section id="counseling" className="px-[7vw] py-[14vh]">
          <div className="mx-auto max-w-[720px]">
            <p className={eyebrow}>Counseling</p>
            <h2 className={`${h2} mb-10`}>まずは30分、話してみませんか。</h2>
            <AnimatePresence mode="wait">
              {sent ? (
                <motion.div key="ok" className={`p-10 text-center ${panel}`} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
                  <p className="text-[40px]">📚</p>
                  <p className="mt-4 text-[20px] font-bold">お申し込みを受け付けました</p>
                  <p className="mt-3 text-[14px] leading-[1.9] opacity-70">日程調整のご案内をメールでお送りします（デモのため送信はされません）。</p>
                </motion.div>
              ) : (
                <motion.form key="form" noValidate onSubmit={submit} className={`flex flex-col gap-5 p-[clamp(20px,4vw,40px)] ${panel}`} exit={{ opacity: 0 }} data-form>
                  {[
                    { name: "name", label: "お名前", type: "text", ph: "山田 花子" },
                    { name: "email", label: "メールアドレス", type: "email", ph: "hanako@example.com" },
                  ].map((f) => (
                    <label key={f.name} className="flex flex-col gap-2 text-[14px]">
                      {f.label}
                      <input name={f.name} type={f.type} placeholder={f.ph} className={`${input} ${errors[f.name] ? "border-[#ff8a7a]" : ""}`} />
                      {errors[f.name] && <span className="text-[12px] text-[#ff8a7a]">{errors[f.name]}</span>}
                    </label>
                  ))}
                  <fieldset className="flex flex-col gap-2 text-[14px]">
                    <legend className="mb-2">気になるコース</legend>
                    <div className="flex flex-wrap gap-2">
                      {COURSES.map((c) => (
                        <label key={c.id} className="cursor-pointer">
                          <input type="radio" name="course" value={c.id} className="peer sr-only" />
                          <span className="block rounded-full border border-[#f5efe0]/20 px-4 py-2 text-[13px] transition-colors peer-checked:border-[#ffd166] peer-checked:bg-[#ffd166] peer-checked:text-[#0c1633] peer-focus-visible:outline-2 peer-focus-visible:outline-[#ffd166]">
                            {c.label}
                          </span>
                        </label>
                      ))}
                    </div>
                    {errors.course && <span className="text-[12px] text-[#ff8a7a]">{errors.course}</span>}
                  </fieldset>
                  <button className="mt-2 rounded-xl bg-[#ffd166] py-4 font-bold text-[#0c1633] transition-transform active:scale-[0.98]">無料で申し込む</button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#f5efe0]/15 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="text-[28px] text-[#ffd166]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center" data-finale>
          <h2 className="text-[clamp(34px,5.4vw,92px)] leading-[1.3] font-bold [text-shadow:0_0_32px_#0c1633,0_0_12px_#0c1633]">
            次のページを、
            <br />
            <span className="text-[#ffd166]">いま、めくろう。</span>
          </h2>
          <Magnetic>
            <a href="#counseling" className="block rounded-full bg-[#ffd166] px-[40px] py-[20px] font-bold text-[#0c1633]">
              無料カウンセリングを予約
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のスクールです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
