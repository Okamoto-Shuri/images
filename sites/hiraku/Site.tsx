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
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import { DEPTS, hirakuState, type DeptId } from "./state";
import Join from "./Join";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const JOBS: { title: string; dept: DeptId; type: "正社員" | "業務委託"; tags: string[] }[] = [
  { title: "バックエンドエンジニア", dept: "eng", type: "正社員", tags: ["Go", "PostgreSQL", "フルリモート可"] },
  { title: "フロントエンドエンジニア", dept: "eng", type: "正社員", tags: ["TypeScript", "React"] },
  { title: "SRE", dept: "eng", type: "業務委託", tags: ["AWS", "週3〜"] },
  { title: "プロダクトデザイナー", dept: "design", type: "正社員", tags: ["Figma", "UXリサーチ"] },
  { title: "UXライター", dept: "design", type: "業務委託", tags: ["週2〜", "フルリモート可"] },
  { title: "フィールドセールス", dept: "sales", type: "正社員", tags: ["中小企業", "未経験歓迎"] },
  { title: "カスタマーサクセス", dept: "sales", type: "正社員", tags: ["オンボーディング"] },
  { title: "人事（採用）", dept: "corp", type: "正社員", tags: ["採用広報"] },
  { title: "経理", dept: "corp", type: "正社員", tags: ["月次決算", "フレックス"] },
];

const QUIZ = [
  {
    q: "仕事で、いちばん嬉しい瞬間は？",
    a: [
      ["動かなかったものが、動いたとき", "eng"],
      ["使いにくさが、なくなったとき", "design"],
      ["お客さんに、ありがとうと言われたとき", "sales"],
      ["チームが、働きやすくなったとき", "corp"],
    ],
  },
  {
    q: "休日につい、やってしまうことは？",
    a: [
      ["家のネットワークの設定", "eng"],
      ["お店のメニューの見にくさを考える", "design"],
      ["知らない人と話しこむ", "sales"],
      ["家計簿をつける", "corp"],
    ],
  },
  {
    q: "得意な道具は？",
    a: [
      ["エディタとターミナル", "eng"],
      ["ペンとふせん", "design"],
      ["電話とカレンダー", "sales"],
      ["スプレッドシート", "corp"],
    ],
  },
] as const;

const FLOW = [
  { step: "カジュアル面談", days: "30分", body: "まずは雑談から。選考ではないので、服装も準備も自由です。" },
  { step: "書類選考", days: "3日以内", body: "職務経歴書、またはポートフォリオを拝見します。" },
  { step: "一次面接", days: "60分", body: "一緒に働くチームのメンバーと話します。" },
  { step: "ワークサンプル", days: "半日", body: "実際の業務に近い課題に、チームと一緒に取り組みます（有給）。" },
  { step: "最終面接・オファー", days: "1週間以内", body: "代表と話したあと、条件をご提示します。" },
];

const VOICES = [
  { who: "エンジニア · 入社2年目", body: "子どものお迎えで16時に抜けても、誰も気にしない。成果で見てくれる会社です。" },
  { who: "デザイナー · 入社1年目", body: "エンジニアとの距離が近く、自分の描いたものがすぐに形になるのが楽しい。" },
  { who: "セールス · 入社3年目", body: "売って終わりではなく、お客さんのお店が繁盛するまで伴走できます。" },
  { who: "人事 · 入社4年目", body: "30人から60人になるまでの組織づくりを、ゼロから任せてもらえました。" },
];

const FAQ = [
  { q: "フルリモートで働けますか？", a: "エンジニアとデザイナーはフルリモートも可能です。月に1回、全員がオフィスに集まる日があります（交通費支給）。" },
  { q: "副業はできますか？", a: "申請制で可能です。いまは社員の約3割が副業をしています。" },
  { q: "未経験でも応募できますか？", a: "セールスとカスタマーサクセスは、業界未経験の方も歓迎しています。入社後3か月の研修があります。" },
  { q: "選考にはどれくらいかかりますか？", a: "カジュアル面談からオファーまで、平均で3週間です。" },
];

const eyebrow = "font-grotesk text-[12px] font-bold tracking-[0.3em] text-[#ff6a3d]";
const h2 = "mt-3 text-[clamp(30px,4.4vw,62px)] leading-[1.3] font-black tracking-[-0.01em]";
const panel = "rounded-[22px] border border-[#1c1c1c]/8 bg-white/75 backdrop-blur-[12px]";

/** いちばん多く選ばれた部署。同数なら先に選んだほう */
function topDept(list: DeptId[]) {
  const count = (id: DeptId) => list.filter((x) => x === id).length;
  return [...list].sort((a, b) => count(b) - count(a) || list.indexOf(a) - list.indexOf(b))[0];
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [assembled, setAssembled] = useState(0);
  const [filter, setFilter] = useState<DeptId | "all">("all");
  const [type, setType] = useState<"all" | "正社員" | "業務委託">("all");
  const [answers, setAnswers] = useState<DeptId[]>([]);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.04, duration: 1.1, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // 組織のセクションで、散らばったノードが組織図にまとまる。以降はまとまったまま
      hirakuState.assemble = 0;
      hirakuState.dept = null;
      ScrollTrigger.create({
        trigger: "[data-org]",
        start: "top 70%",
        end: "bottom bottom",
        onUpdate: (self) => {
          hirakuState.assemble = self.progress;
          setAssembled(self.progress);
        },
        onLeave: () => (hirakuState.assemble = 1),
        onLeaveBack: () => (hirakuState.assemble = 0),
      });

      countUp(root.current!);
      fadeUp("[data-num]", q("[data-nums]"), { stagger: 0.08 });
      fadeUp("[data-quiz] > *", q("[data-quiz]"), { stagger: 0.1 });
      fadeUp("[data-jobs] > *", q("[data-jobs]"), { stagger: 0.08 });
      gsap.from("[data-flow]", { opacity: 0, y: 40, stagger: 0.12, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: "[data-flows]", start: "top 75%" } });
      gsap.from("[data-flow-line]", { scaleX: 0, transformOrigin: "left", duration: 1.6, ease: "power2.inOut", scrollTrigger: { trigger: "[data-flows]", start: "top 75%" } });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const focus = (d: DeptId | "all") => {
    setFilter(d);
    hirakuState.dept = d === "all" ? null : d;
  };
  const jobs = JOBS.filter((j) => (filter === "all" || j.dept === filter) && (type === "all" || j.type === type));

  const done = answers.length === QUIZ.length;
  const result = done ? topDept(answers) : null;
  const answer = (d: DeptId) => {
    const next = [...answers, d];
    setAnswers(next);
    if (next.length === QUIZ.length) hirakuState.dept = topDept(next);
  };
  const deptOf = (id: DeptId) => DEPTS.find((d) => d.id === id)!;

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="hiraku" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#1c1c1c]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>HIRAKU INC. — CAREERS</p>
          <h1 className="text-[clamp(40px,6.6vw,112px)] leading-[1.25] font-black tracking-[-0.02em]" data-title data-intro>
            ひとりひとりが、
            <br />
            つながって
            <br />
            組織になる。
          </h1>
          <div className="flex max-w-[460px] flex-col gap-8 text-[16px] leading-[2] text-[#1c1c1c]/75" data-hero-sub>
            <p>株式会社ひらくは、まちの小さなお店のための予約と顧客管理のサービスをつくっています。いま、61人。次の仲間を探しています。</p>
            <Magnetic className="self-start">
              <a href="#jobs" className="block rounded-full bg-[#1c1c1c] px-[34px] py-[18px] font-bold text-white">
                募集中の職種を見る
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="relative h-[280svh]" data-org>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className="w-[min(100%,400px)]">
              <p className={eyebrow}>OUR TEAM</p>
              <h2 className={h2}>{assembled < 0.5 ? "最初は、ひとりずつ。" : "いまは、61人のチーム。"}</h2>
              <p className="mt-5 leading-[2] text-[#1c1c1c]/75">2019年、3人で始めた会社です。ひとりが入るたびに、できることがひとつ増えてきました。</p>
              <ul className="mt-8 flex flex-col gap-2">
                {DEPTS.map((d, i) => (
                  <motion.li key={d.id} className="flex items-center gap-3 text-[14px]" animate={{ opacity: assembled > 0.3 + i * 0.12 ? 1 : 0.2, x: assembled > 0.3 + i * 0.12 ? 0 : -10 }}>
                    <span className="size-3 rounded-full" style={{ background: d.color }} />
                    {d.name}
                    <span className="font-grotesk opacity-50">{[22, 9, 18, 12][i]}人</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]" data-nums>
          <p className={eyebrow}>NUMBERS</p>
          <h2 className={`${h2} mb-10`}>数字で見る、ひらく</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4">
            {[
              { to: 32, unit: "歳", k: "平均年齢" },
              { to: 78, unit: "%", k: "リモートワーク率" },
              { to: 100, unit: "%", k: "育休からの復帰率" },
              { to: 92, unit: "%", k: "有給休暇の取得率" },
            ].map((s) => (
              <div key={s.k} className={`p-7 ${panel}`} data-num>
                <p className="font-grotesk text-[56px] leading-none font-bold">
                  <span data-to={s.to}>0</span>
                  <small className="ml-1 text-[18px] text-[#ff6a3d]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-60">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[760px] p-[clamp(24px,4vw,48px)] ${panel}`} data-quiz>
            <p className={eyebrow}>JOB MATCH</p>
            <h2 className={h2}>
              向いている職種を、
              <br />
              3問で
            </h2>
            <div className="mt-6 min-h-[300px]">
              <AnimatePresence mode="wait">
                {!done ? (
                  <motion.div key={answers.length} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3 }}>
                    <p className="font-grotesk text-[13px] opacity-50">
                      Q{answers.length + 1} / {QUIZ.length}
                    </p>
                    <p className="mt-2 text-[22px] font-black">{QUIZ[answers.length].q}</p>
                    <div className="mt-6 grid gap-2 sm:grid-cols-2">
                      {QUIZ[answers.length].a.map(([label, d]) => (
                        <motion.button
                          key={label}
                          onClick={() => answer(d)}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          className="rounded-2xl border-2 border-[#1c1c1c]/10 p-4 text-left text-[15px] font-bold transition-colors hover:border-[#1c1c1c]"
                        >
                          {label}
                        </motion.button>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="result" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                    <p className="text-[14px] opacity-60">あなたに向いているのは</p>
                    <p className="mt-2 text-[40px] font-black" style={{ color: deptOf(result!).color }}>
                      {deptOf(result!).name}
                    </p>
                    <p className="mt-2 text-[14px] opacity-70">背景の組織図で、このチームが浮かび上がっています。</p>
                    <div className="mt-6 flex flex-wrap gap-2">
                      {JOBS.filter((j) => j.dept === result).map((j) => (
                        <a key={j.title} href="#jobs" onClick={() => focus(result!)} className="rounded-full bg-[#1c1c1c] px-4 py-2 text-[13px] font-bold text-white">
                          {j.title} →
                        </a>
                      ))}
                    </div>
                    <button onClick={() => (setAnswers([]), (hirakuState.dept = null))} className="mt-6 text-[14px] underline underline-offset-4 opacity-60">
                      もう一度
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section id="jobs" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[960px] p-[clamp(20px,4vw,48px)] ${panel}`} data-jobs>
            <p className={eyebrow}>OPEN POSITIONS</p>
            <h2 className={h2}>募集中の職種</h2>
            <div className="mt-8 flex flex-wrap gap-2">
              {[{ id: "all" as const, name: "すべて", color: "#1c1c1c" }, ...DEPTS].map((d) => (
                <button key={d.id} onClick={() => focus(d.id)} className={`relative rounded-full px-4 py-2 text-[13px] font-bold ${filter === d.id ? "text-white" : "bg-[#1c1c1c]/5"}`}>
                  {filter === d.id && <motion.span layoutId="hiraku-filter" className="absolute inset-0 rounded-full" style={{ background: d.color }} />}
                  <span className="relative">{d.name}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-[13px]">
              {(["all", "正社員", "業務委託"] as const).map((t) => (
                <label key={t} className="flex cursor-pointer items-center gap-1.5">
                  <input type="radio" name="type" checked={type === t} onChange={() => setType(t)} className="accent-[#ff6a3d]" />
                  {t === "all" ? "雇用形態すべて" : t}
                </label>
              ))}
            </div>
            <motion.ul layout className="mt-6 flex flex-col">
              <AnimatePresence mode="popLayout">
                {jobs.map((j) => (
                  <motion.li
                    key={j.title}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="group flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#1c1c1c]/10 py-5"
                  >
                    <span className="size-2.5 rounded-full" style={{ background: deptOf(j.dept).color }} />
                    <span className="flex-1 text-[17px] font-bold transition-transform group-hover:translate-x-1">{j.title}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {[j.type, ...j.tags].map((t) => (
                        <span key={t} className="rounded-full border border-[#1c1c1c]/12 px-2.5 py-1 text-[11px]">
                          {t}
                        </span>
                      ))}
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
              {jobs.length === 0 && <li className="border-t border-[#1c1c1c]/10 py-8 text-center text-[14px] opacity-60">条件に合う職種は、いまは募集していません。</li>}
            </motion.ul>
          </div>
        </section>

        <Join />

        <section className="px-[7vw] py-[12vh]" data-flows>
          <p className={eyebrow}>PROCESS</p>
          <h2 className={`${h2} mb-12`}>選考の流れ</h2>
          <div className="relative">
            <div className="absolute top-[22px] right-0 left-0 hidden h-0.5 bg-[#ff6a3d] md:block" data-flow-line />
            <ol className="grid gap-6 md:grid-cols-5">
              {FLOW.map((f, i) => (
                <li key={f.step} className="relative" data-flow>
                  <span className="relative grid size-11 place-items-center rounded-full bg-[#1c1c1c] font-grotesk font-bold text-white">{i + 1}</span>
                  <p className="mt-4 text-[16px] font-black">{f.step}</p>
                  <p className="mt-1 font-grotesk text-[12px] text-[#ff6a3d]">{f.days}</p>
                  <p className="mt-2 text-[13px] leading-[1.8] opacity-70">{f.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="overflow-hidden py-[10vh]">
          <p className={`${eyebrow} px-[7vw]`}>VOICES</p>
          <div className="mt-8 flex w-max animate-marquee gap-5 hover:[animation-play-state:paused]">
            {[...VOICES, ...VOICES].map((v, i) => (
              <figure key={i} className={`w-[min(80vw,340px)] shrink-0 p-7 ${panel}`}>
                <blockquote className="leading-[1.9]">「{v.body}」</blockquote>
                <figcaption className="mt-4 text-[12px] font-bold text-[#ff6a3d]">{v.who}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくある質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#1c1c1c]/15 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] text-[#1c1c1c]/70"
            iconClass="text-[28px] text-[#ff6a3d]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,84px)] leading-[1.3] font-black">
            62人目は、
            <br />
            あなたかもしれない。
          </h2>
          <Magnetic>
            <a href="#jobs" className="block rounded-full bg-[#ff6a3d] px-[40px] py-[20px] font-bold text-white">
              カジュアル面談を申し込む
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の会社の採用サイトです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
