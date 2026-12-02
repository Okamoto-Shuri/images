"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import Accordion from "@/components/Accordion";
import { charsIn, fadeUp } from "@/lib/anim";
import { SOURCES, flowState } from "./state";
import Builder from "./Builder";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STAGES = [
  { title: "散らばっている", body: "顧客情報は CRM に、売上は EC に、広告の成果は管理画面に。数字を集めるだけで、毎週半日かかっていませんか。" },
  { title: "つなぐ", body: "FLOWLINE は、クリックだけで各サービスとつながります。コードを書く必要はありません。" },
  { title: "流れつづける", body: "一度つなげば、データは5分ごとに自動で集まり、整えられ、必要な場所へ届きます。" },
];

const FEATURES = [
  { title: "ノーコードで連携", body: "120以上のサービスに、ログインするだけでつながります。", icon: "⇄" },
  { title: "自動で名寄せ", body: "表記ゆれや重複した顧客を、AI が自動でひとつにまとめます。", icon: "◎" },
  { title: "異常を通知", body: "売上や広告費が急に変わったら、チャットにすぐ知らせます。", icon: "△" },
];

const PLANS = [
  { id: "starter", name: "Starter", seat: 0, base: 0, max: 3, body: "まずは小さく試したいチームに。連携は3つまで。" },
  { id: "team", name: "Team", seat: 1200, base: 9800, max: 100, body: "部署をまたいでデータを使うチームに。連携は無制限。" },
  { id: "enterprise", name: "Enterprise", seat: 2400, base: 49800, max: Infinity, body: "SSO、監査ログ、専任サポートが必要な会社に。" },
];

const FAQ = [
  { q: "無料期間はありますか？", a: "Team プランを14日間、無料でお試しいただけます。クレジットカードの登録は不要です。" },
  { q: "データはどこに保存されますか？", a: "国内のデータセンターに暗号化して保存します。ISMS（ISO 27001）を取得しています。" },
  { q: "途中でプランを変えられますか？", a: "いつでも変更できます。料金は日割りで計算します。" },
  { q: "導入の支援はありますか？", a: "Team 以上のプランでは、最初の連携設定をオンラインでお手伝いします。" },
];

const eyebrow = "font-mono text-[12px] tracking-[0.2em] text-[#37e6c8]";
const h2 = "mt-3 font-grotesk text-[clamp(30px,4.2vw,60px)] leading-[1.25] font-bold tracking-[-0.02em]";
const panel = "rounded-[18px] border border-white/8 bg-[#0c1222]/75 backdrop-blur-[14px]";

function TiltCard({ children }: { children: React.ReactNode }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 200, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 200, damping: 18 });
  return (
    <motion.div
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => (mx.set(0), my.set(0))}
      className={`p-8 ${panel}`}
      data-feature
    >
      {children}
    </motion.div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(0);
  const [active, setActive] = useState<boolean[]>(flowState.active);
  const [seats, setSeats] = useState(12);
  const [yearly, setYearly] = useState(true);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.03, duration: 1.1, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // パイプは、つなぐセクションを通過するあいだに伸びていく。以降はつながったまま
      flowState.connect = 0.04;
      ScrollTrigger.create({
        trigger: "[data-connect]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          flowState.connect = Math.max(0.04, Math.min(1, self.progress * 1.25));
          setStage(Math.min(STAGES.length - 1, Math.floor(self.progress * STAGES.length)));
        },
        onLeave: () => (flowState.connect = 1),
        onLeaveBack: () => (flowState.connect = 0.04),
      });

      fadeUp("[data-integrations] > *", q("[data-integrations]"), { stagger: 0.1 });
      fadeUp("[data-feature]", q("[data-features]"), { stagger: 0.1 });
      fadeUp("[data-pricing] > *", q("[data-pricing]"), { stagger: 0.08 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const toggle = (i: number) => {
    const next = active.map((v, j) => (j === i ? !v : v));
    setActive(next);
    flowState.active = next;
  };
  const perMin = SOURCES.reduce((s, src, i) => s + (active[i] ? src.perMin : 0), 0);
  const count = active.filter(Boolean).length;

  const priceOf = (p: (typeof PLANS)[number]) => {
    const monthly = p.base + p.seat * seats;
    return yearly ? Math.round(monthly * 0.8) : monthly;
  };
  const best = PLANS.find((p) => seats <= p.max)!;

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="flowline" />
      <main ref={root} className="relative z-1 font-jp text-[#e6ebf7]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>{"// FLOWLINE — DATA PIPELINE FOR TEAMS"}</p>
          <h1 className="text-[clamp(40px,6.4vw,108px)] leading-[1.2] font-black tracking-[-0.02em]" data-title data-intro>
            散らばったデータを、
            <br />
            一本の流れに。
          </h1>
          <div className="flex max-w-[460px] flex-col gap-8 text-[16px] leading-[2] opacity-80" data-hero-sub>
            <p>FLOWLINE は、社内のあちこちにあるデータを自動で集めて、整えて、届けるサービスです。</p>
            <div className="flex flex-wrap gap-3">
              <Magnetic>
                <a href="#pricing" className="block rounded-full bg-[#4f7cff] px-[30px] py-[16px] font-bold text-white shadow-[0_0_40px_rgba(79,124,255,0.45)]">
                  14日間 無料で試す
                </a>
              </Magnetic>
              <a href="#integrations" className="rounded-full border border-white/20 px-[26px] py-[16px] font-bold">
                連携先を見る
              </a>
            </div>
          </div>
        </section>

        <section className="relative h-[320svh]" data-connect>
          <div className="sticky top-0 flex h-svh items-end px-[7vw] pb-[14vh]">
            <div className="w-[min(100%,420px)]">
              <p className={eyebrow}>
                {"// STEP "}
                {String(stage + 1).padStart(2, "0")}
              </p>
              <AnimatePresence mode="wait">
                <motion.div key={stage} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }}>
                  <h2 className={h2}>{STAGES[stage].title}</h2>
                  <p className="mt-4 leading-[2] opacity-75">{STAGES[stage].body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section id="integrations" className="px-[7vw] py-[14vh]">
          <div className={`max-w-[620px] p-[clamp(22px,3.4vw,44px)] ${panel}`} data-integrations>
            <p className={eyebrow}>{"// INTEGRATIONS"}</p>
            <h2 className={h2}>
              連携を、
              <br />
              オン・オフしてみる
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SOURCES.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => toggle(i)}
                  aria-pressed={active[i]}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors ${active[i] ? "border-[#4f7cff]/70 bg-[#4f7cff]/12" : "border-white/10 opacity-60"}`}
                >
                  <span>
                    <span className="block text-[14px] font-bold">{s.name}</span>
                    <span className="font-mono text-[11px] opacity-60">{s.en}</span>
                  </span>
                  <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${active[i] ? "bg-[#4f7cff]" : "bg-white/15"}`}>
                    <motion.span className="absolute top-0.5 size-4 rounded-full bg-white" animate={{ left: active[i] ? 18 : 2 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} />
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-8 flex items-end justify-between border-t border-white/10 pt-6">
              <div>
                <p className="text-[12px] opacity-60">同期しているデータ</p>
                <p className="font-grotesk text-[40px] leading-none font-bold tabular-nums">
                  {perMin.toLocaleString()}
                  <small className="ml-1 text-[14px] font-normal opacity-70">件 / 分</small>
                </p>
              </div>
              <p className="text-right text-[13px] opacity-70">
                {count} / {SOURCES.length} 連携
              </p>
            </div>
            <p className="mt-4 text-[12px] opacity-50">※ オフにした入力元は、背景のパイプラインでも流れが止まります</p>
          </div>
        </section>

        <Builder />

        <section className="px-[7vw] py-[12vh]" data-features>
          <p className={eyebrow}>{"// FEATURES"}</p>
          <h2 className={`${h2} mb-10`}>集める、整える、届ける</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
            {FEATURES.map((f) => (
              <TiltCard key={f.title}>
                <span className="grid size-12 place-items-center rounded-xl bg-[#4f7cff]/15 text-[22px] text-[#8fb0ff]">{f.icon}</span>
                <h3 className="mt-5 text-[20px] font-bold">{f.title}</h3>
                <p className="mt-2 text-[14px] leading-[1.9] opacity-70">{f.body}</p>
              </TiltCard>
            ))}
          </div>
        </section>

        <section id="pricing" className="px-[7vw] py-[12vh]">
          <div className={`p-[clamp(20px,4vw,48px)] ${panel}`} data-pricing>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className={eyebrow}>{"// PRICING"}</p>
                <h2 className={h2}>人数で、料金を比べる</h2>
              </div>
              <div className="flex rounded-full bg-white/6 p-1 text-[13px]">
                {[
                  [false, "月払い"],
                  [true, "年払い −20%"],
                ].map(([v, label]) => (
                  <button key={String(v)} onClick={() => setYearly(v as boolean)} className="relative rounded-full px-4 py-2 font-bold">
                    {yearly === v && <motion.span layoutId="flow-billing" className="absolute inset-0 rounded-full bg-[#4f7cff]" />}
                    <span className="relative">{label as string}</span>
                  </button>
                ))}
              </div>
            </div>
            <label className="mt-8 flex flex-col gap-3">
              <span className="flex items-end justify-between">
                <span className="text-[13px] font-bold">使う人数</span>
                <span className="font-grotesk text-[40px] leading-none font-bold">
                  {seats}
                  <small className="ml-1 text-[14px] font-normal">人</small>
                </span>
              </span>
              <input type="range" min={1} max={200} value={seats} onChange={(e) => setSeats(Number(e.target.value))} className="accent-[#4f7cff]" />
            </label>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {PLANS.map((p) => {
                const ok = seats <= p.max;
                const rec = best.id === p.id;
                return (
                  <motion.div
                    key={p.id}
                    layout
                    className={`relative flex flex-col gap-3 rounded-2xl border p-6 transition-[opacity,border-color] ${rec ? "border-[#37e6c8]/70 bg-[#37e6c8]/6" : "border-white/10"} ${ok ? "" : "opacity-35"}`}
                  >
                    {rec && (
                      <motion.span layoutId="flow-rec" className="absolute -top-3 left-6 rounded-full bg-[#37e6c8] px-3 py-1 text-[11px] font-bold text-[#070b14]">
                        おすすめ
                      </motion.span>
                    )}
                    <h3 className="font-grotesk text-[22px] font-bold">{p.name}</h3>
                    <p className="font-grotesk text-[32px] font-bold tabular-nums">
                      {p.id === "enterprise" ? "要相談" : `¥${priceOf(p).toLocaleString()}`}
                      {p.id !== "enterprise" && <small className="ml-1 text-[12px] font-normal opacity-60">/ 月</small>}
                    </p>
                    <p className="text-[13px] leading-[1.8] opacity-70">{p.body}</p>
                    {!ok && <p className="text-[12px] text-[#ff8a8a]">{p.max}人までのプランです</p>}
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>{"// FAQ"}</p>
          <h2 className={`${h2} mb-10`}>よくある質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/12 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-70"
            iconClass="text-[28px] text-[#37e6c8]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,84px)] leading-[1.3] font-black">
            集計の半日を、
            <br />
            考える半日に。
          </h2>
          <Magnetic>
            <a href="#pricing" className="block rounded-full bg-[#4f7cff] px-[40px] py-[20px] font-bold text-white shadow-[0_0_40px_rgba(79,124,255,0.45)]">
              14日間 無料で試す
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空のSaaSです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
