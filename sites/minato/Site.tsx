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
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import { DESTS, minatoState } from "./state";
import Packer from "./Packer";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STATUSES = ["集荷しました", "湊港の倉庫に到着", "仕分けが完了", "配送先へ輸送中", "お届けしました"];

const SIZES = [
  { id: "60", label: "60サイズ", base: 900 },
  { id: "100", label: "100サイズ", base: 1400 },
  { id: "160", label: "160サイズ", base: 2300 },
  { id: "pallet", label: "パレット", base: 9800 },
];
const TEMPS = [
  { id: "normal", label: "常温", k: 1 },
  { id: "chill", label: "冷蔵", k: 1.3 },
  { id: "frozen", label: "冷凍", k: 1.5 },
];

const FAQ = [
  { q: "1個から頼めますか？", a: "はい。個人の方も、1個から集荷に伺います。法人の方は月間の出荷量に応じた契約料金もご用意しています。" },
  { q: "集荷は何時まで受け付けていますか？", a: "当日集荷は14時までのご依頼で承ります。倉庫への持ち込みは20時まで受け付けています。" },
  { q: "冷凍品はどこまで運べますか？", a: "−20℃の冷凍倉庫と冷凍車で、全国どこへでもお届けします。" },
  { q: "荷物の保険はありますか？", a: "1個あたり30万円までの補償が、運賃に含まれています。それ以上の場合は追加の保険をかけられます。" },
];

const eyebrow = "font-mono text-[12px] tracking-[0.25em] text-[#ff8a1f]";
const h2 = "mt-3 text-[clamp(30px,4.2vw,60px)] leading-[1.3] font-black";
const panel = "rounded-[14px] border border-white/10 bg-[#0e1621]/78 backdrop-blur-[12px]";

/** 追跡番号の数字から、デモ用の配送状況を決める（同じ番号なら毎回同じ結果） */
function track(code: string) {
  const digits = code.replace(/\D/g, "");
  const sum = digits.split("").reduce((s, d) => s + Number(d), 0);
  const stage = sum % STATUSES.length;
  const dest = DESTS[sum % DESTS.length];
  return { stage, dest };
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [stacked, setStacked] = useState(0);
  const [routed, setRouted] = useState(0);
  const [code, setCode] = useState("");
  const [result, setResult] = useState<{ ok: false; msg: string } | { ok: true; code: string; stage: number; dest: (typeof DESTS)[number]; times: string[] } | null>(null);
  const [size, setSize] = useState(1);
  const [count, setCount] = useState(10);
  const [dest, setDest] = useState(3);
  const [temp, setTemp] = useState(0);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.1, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // 読み込み時に数個だけ積んでおき、ヤードのセクションで満載にする
      minatoState.stack = 0.12;
      minatoState.routes = 0;
      ScrollTrigger.create({
        trigger: "[data-yard]",
        start: "top 80%",
        end: "bottom bottom",
        onUpdate: (self) => {
          minatoState.stack = Math.max(0.12, self.progress);
          setStacked(self.progress);
        },
        onLeave: () => (minatoState.stack = 1),
        onLeaveBack: () => (minatoState.stack = 0.12),
      });
      ScrollTrigger.create({
        trigger: "[data-routes]",
        start: "top 60%",
        end: "bottom bottom",
        onUpdate: (self) => {
          minatoState.routes = self.progress;
          setRouted(self.progress);
        },
        onLeave: () => (minatoState.routes = 1),
        onLeaveBack: () => (minatoState.routes = 0),
      });

      countUp(root.current!);
      fadeUp("[data-track] > *", q("[data-track]"), { stagger: 0.1 });
      fadeUp("[data-quote] > *", q("[data-quote]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const lookup = (e?: FormEvent<HTMLFormElement>, value = code) => {
    e?.preventDefault();
    const v = value
      .trim()
      .toUpperCase()
      .replace(/[－ー−‐]/g, "-");
    if (!/^MN-?\d{8}$/.test(v)) return setResult({ ok: false, msg: "追跡番号は「MN-」に続く8桁の数字です（例：MN-20261024）" });
    const r = track(v);
    // 各段階の時刻は、いまから逆算して並べる
    const now = Date.now();
    const times = STATUSES.map((_, i) => {
      const d = new Date(now - (r.stage - i) * 5.5 * 3600000);
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    });
    setResult({ ok: true, code: v, ...r, times });
  };

  const sz = SIZES[size];
  const d = DESTS[dest];
  const tp = TEMPS[temp];
  const unit = Math.round(((sz.base + d.zone * (size === 3 ? 2400 : 220)) * tp.k) / 10) * 10;
  // 10個以上で5%、50個以上で12%引き
  const discount = count >= 50 ? 0.12 : count >= 10 ? 0.05 : 0;
  const total = Math.round(unit * count * (1 - discount));
  const eta = d.days + (tp.id === "frozen" ? 1 : 0);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="minato" />
      <main ref={root} className="relative z-1 font-jp text-[#e8edf3]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]">
          <p className={eyebrow}>MINATO LOGISTICS — SINCE 1962</p>
          <h1 className="text-[clamp(44px,7.4vw,124px)] leading-[1.2] font-black" data-title data-intro>
            積んで、運んで、
            <br />
            届ける。
          </h1>
          <div className="flex max-w-[440px] flex-col gap-8 text-[16px] leading-[2] opacity-80" data-hero-sub>
            <p>湊ロジスティクスは、港の倉庫から全国へ荷物を届ける物流会社です。1個の小包から、コンテナ1本まで。</p>
            <div className="flex flex-wrap gap-3">
              <Magnetic>
                <a href="#quote" className="block rounded-[8px] bg-[#ff8a1f] px-[28px] py-[16px] font-bold text-[#0e1621]">
                  見積もりをとる
                </a>
              </Magnetic>
              <a href="#track" className="rounded-[8px] border border-white/20 px-[24px] py-[16px] font-bold">
                荷物を追跡する
              </a>
            </div>
          </div>
        </section>

        <section className="relative h-[260svh]" data-yard>
          <div className="sticky top-0 flex h-svh items-end px-[7vw] pb-[14vh]">
            <div className={`w-[min(100%,380px)] p-7 ${panel}`}>
              <p className={eyebrow}>YARD — 湊港 第3ヤード</p>
              <p className="mt-4 font-grotesk text-[56px] leading-none font-bold tabular-nums">
                {Math.round(stacked * 64)}
                <small className="ml-1 text-[16px] font-normal opacity-70">/ 64 本</small>
              </p>
              <p className="mt-4 text-[14px] leading-[1.9] opacity-75">クレーンが1本ずつコンテナを下ろし、行き先ごとに並べていきます。1日に扱うコンテナは、およそ2,400本。</p>
            </div>
          </div>
        </section>

        <section className="relative h-[260svh]" data-routes>
          <div className="sticky top-0 flex h-svh items-center px-[7vw]">
            <div className={`w-[min(100%,380px)] p-7 ${panel}`}>
              <p className={eyebrow}>NETWORK</p>
              <h2 className="mt-3 text-[28px] font-black">港から、6つの拠点へ</h2>
              <ul className="mt-5 flex flex-col">
                {DESTS.map((x, i) => {
                  const on = routed * 1.6 - i * 0.12 >= 1;
                  return (
                    <li key={x.name} className={`flex items-center justify-between border-t border-white/10 py-2.5 text-[14px] transition-opacity duration-500 ${on ? "opacity-100" : "opacity-30"}`}>
                      <span className="flex items-center gap-2">
                        <span className={`size-2 rounded-full ${on ? "bg-[#2bb3c0]" : "bg-white/30"}`} />
                        {x.name}
                      </span>
                      <span className="font-mono text-[12px] text-[#ff8a1f]">{x.days === 1 ? "翌日" : `${x.days}日後`}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[10vh]">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4">
            {[
              { to: 2400, unit: "本", k: "1日に扱うコンテナ" },
              { to: 98.7, dec: 1, unit: "%", k: "時間どおりに届いた割合" },
              { to: 36, unit: "拠点", k: "全国の倉庫" },
              { to: 820, unit: "台", k: "自社のトラック" },
            ].map((s) => (
              <div key={s.k} className={`p-7 ${panel}`}>
                <p className="font-grotesk text-[clamp(36px,3.6vw,50px)] leading-none font-bold">
                  <span data-to={s.to} data-dec={s.dec ?? 0}>
                    0
                  </span>
                  <small className="ml-1 text-[15px] text-[#ff8a1f]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-65">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="track" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto max-w-[760px] p-[clamp(22px,4vw,44px)] ${panel}`} data-track>
            <p className={eyebrow}>TRACKING</p>
            <h2 className={h2}>荷物を追跡する</h2>
            <form onSubmit={lookup} className="mt-6 flex flex-wrap gap-3">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="MN-20261024"
                aria-label="追跡番号"
                className="min-w-0 flex-1 rounded-[8px] border border-white/15 bg-white/5 px-5 py-4 font-mono text-[17px] tracking-[0.1em] uppercase outline-none focus:border-[#ff8a1f]"
              />
              <button className="rounded-[8px] bg-[#ff8a1f] px-7 py-4 font-bold text-[#0e1621]">追跡</button>
            </form>
            <button onClick={() => (setCode("MN-20261024"), lookup(undefined, "MN-20261024"))} className="mt-3 text-[12px] underline underline-offset-4 opacity-60 hover:opacity-100">
              サンプルの番号で試す
            </button>
            <AnimatePresence mode="wait">
              {result && !result.ok && (
                <motion.p key="err" className="mt-5 rounded-[8px] bg-[#c2452d]/20 p-4 text-[14px] text-[#ffb3a3]" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {result.msg}
                </motion.p>
              )}
              {result && result.ok && (
                <motion.div key={result.code} className="mt-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <p className="flex flex-wrap justify-between gap-2 text-[13px]">
                    <span className="font-mono">{result.code}</span>
                    <span className="opacity-70">湊港 → {result.dest.name}</span>
                  </p>
                  <ol className="relative mt-5 ml-2 border-l-2 border-white/10">
                    {STATUSES.map((s, i) => {
                      const done = i <= result.stage;
                      return (
                        <motion.li key={s} className="relative pb-5 pl-6 last:pb-0" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}>
                          <span
                            className={`absolute top-1 -left-[7px] size-3 rounded-full ${i === result.stage ? "bg-[#ff8a1f] shadow-[0_0_0_4px_rgba(255,138,31,0.25)]" : done ? "bg-[#2bb3c0]" : "bg-[#0e1621] ring-2 ring-white/20"}`}
                          />
                          <p className={`text-[15px] font-bold ${done ? "" : "opacity-35"}`}>{s}</p>
                          <p className="font-mono text-[12px] opacity-50">{done ? result.times[i] : "—"}</p>
                        </motion.li>
                      );
                    })}
                  </ol>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        <Packer />

        <section id="quote" className="px-[7vw] py-[12vh]">
          <div className={`mx-auto grid max-w-[1000px] gap-10 p-[clamp(22px,4vw,44px)] md:grid-cols-[1.2fr_1fr] ${panel}`} data-quote>
            <div className="flex flex-col gap-6">
              <div>
                <p className={eyebrow}>QUOTE</p>
                <h2 className={h2}>運賃を見積もる</h2>
              </div>
              <div>
                <p className="text-[13px] font-bold">大きさ</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SIZES.map((s, i) => (
                    <button
                      key={s.id}
                      onClick={() => setSize(i)}
                      className={`rounded-[8px] border px-3 py-3 text-[13px] font-bold transition-colors ${size === i ? "border-[#ff8a1f] bg-[#ff8a1f]/12" : "border-white/12"}`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-2">
                <span className="flex justify-between text-[13px] font-bold">
                  個数
                  <span className="font-grotesk text-[16px]">{count} 個</span>
                </span>
                <input type="range" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} className="accent-[#ff8a1f]" />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-[13px] font-bold">届け先</span>
                <select value={dest} onChange={(e) => setDest(Number(e.target.value))} className="rounded-[8px] border border-white/15 bg-[#0e1621] px-4 py-3 text-[15px] outline-none focus:border-[#ff8a1f]">
                  {DESTS.map((x, i) => (
                    <option key={x.name} value={i}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <p className="text-[13px] font-bold">温度帯</p>
                <div className="mt-3 flex gap-2">
                  {TEMPS.map((t, i) => (
                    <button key={t.id} onClick={() => setTemp(i)} className={`relative rounded-full px-5 py-2 text-[14px] ${temp === i ? "text-[#0e1621]" : "bg-white/6"}`}>
                      {temp === i && <motion.span layoutId="minato-temp" className="absolute inset-0 rounded-full bg-[#2bb3c0]" />}
                      <span className="relative font-bold">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-6 rounded-[10px] bg-[#ff8a1f] p-7 text-[#0e1621]">
              <div>
                <p className="text-[13px] font-bold opacity-70">見積もり（税込）</p>
                <AnimatePresence mode="popLayout">
                  <motion.p key={total} className="font-grotesk text-[clamp(40px,4.6vw,58px)] leading-tight font-bold" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                    ¥{total.toLocaleString()}
                  </motion.p>
                </AnimatePresence>
                <p className="text-[13px] font-bold opacity-75">
                  1個あたり ¥{unit.toLocaleString()}
                  {discount > 0 && ` · まとめて${Math.round(discount * 100)}%引き`}
                </p>
              </div>
              <div className="rounded-[8px] bg-[#0e1621]/10 p-4 text-[14px] font-bold">
                湊港 → {d.name}
                <br />
                <span className="text-[24px]">{eta === 1 ? "翌日" : `${eta}日後`}</span> にお届け
              </div>
              <button className="rounded-[8px] bg-[#0e1621] py-4 font-bold text-white">この内容で集荷を依頼</button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-white/12 last:border-b"
            buttonClass="py-6 text-[17px] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-70"
            iconClass="text-[28px] text-[#ff8a1f]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(34px,5.4vw,84px)] leading-[1.3] font-black">
            明日の朝、
            <br />
            誰かの玄関へ。
          </h2>
          <Magnetic>
            <a href="#quote" className="block rounded-[8px] bg-[#ff8a1f] px-[40px] py-[20px] font-bold text-[#0e1621]">
              見積もりをとる
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-50">※ 架空の物流会社です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
