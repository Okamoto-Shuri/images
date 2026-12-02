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
import { charsIn, fadeUp, scrubWords } from "@/lib/anim";
import { MONTHS, hanaState } from "./state";
import Uranai from "./Uranai";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const SIZES = [
  { id: "s", label: "S", price: 3300, n: 5 },
  { id: "m", label: "M", price: 5500, n: 8 },
  { id: "l", label: "L", price: 8800, n: 12 },
];
const STYLES = ["ナチュラル", "モダン", "和"];
const WRAPS = [
  { id: "kinari", name: "生成り", c: "#efe6d8" },
  { id: "sakura", name: "桜", c: "#f6d2d8" },
  { id: "sumi", name: "墨", c: "#2f2a2c" },
  { id: "wakakusa", name: "若草", c: "#cfe0c3" },
];

const PLANS = [
  { name: "月に1度", price: 3980, body: "その月の主役の花を、小さな花束で。", tag: "" },
  { name: "月に2度", price: 6980, body: "月のはじめと半ばに。季節の移ろいを2回楽しめます。", tag: "いちばん人気" },
  { name: "毎週", price: 12800, body: "食卓にいつも花がある暮らし。枝ものが加わることも。", tag: "" },
];

const VOICES = [
  { who: "30代 · 会社員", body: "仕事から帰ると、テーブルに季節がある。それだけで一週間が違います。" },
  { who: "40代 · 在宅勤務", body: "知らなかった花の名前を、毎月ひとつずつ覚えていくのが楽しみです。" },
  { who: "20代 · 一人暮らし", body: "Sサイズでも、部屋の空気が変わる。花瓶も一緒に選んでもらいました。" },
  { who: "50代 · 母への贈り物", body: "遠くに住む母へ毎月。電話で花の話をするようになりました。" },
];

const FAQ = [
  { q: "花はどれくらいもちますか？", a: "季節や花の種類によりますが、5日〜2週間が目安です。長持ちさせるコツを書いたカードを同封しています。" },
  { q: "花瓶がありません。", a: "初回に限り、サイズに合ったガラスの花瓶を ¥1,100 でお付けできます。" },
  { q: "不在のときはどうなりますか？", a: "宅配ボックスへのお届けに対応しています。専用の保水パックで、24時間は水がなくても大丈夫です。" },
  { q: "花粉が気になります。", a: "ユリなど花粉が落ちやすい花は、あらかじめ花粉を取り除いてからお届けしています。" },
];

const eyebrow = "font-serif text-[16px] italic tracking-[0.05em] text-[#d9577a]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,60px)] leading-[1.45] font-semibold";
const panel = "rounded-[28px] border border-[#3a2a2e]/8 bg-white/65 backdrop-blur-[12px]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState(hanaState.month);
  const [size, setSize] = useState("m");
  const [style, setStyle] = useState(STYLES[0]);
  const [wrap, setWrap] = useState(WRAPS[1].id);
  const [message, setMessage] = useState("いつもありがとう。\n季節の花をどうぞ。");
  const [zip, setZip] = useState<{ ok: boolean; text: string } | null>(null);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.07, duration: 1.3, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });

      // 最初は全部つぼみ。ページの最後までスクロールすると花束の全部が満開になる。
      // 花ごとの咲く順番は Scene の FLOWERS[].bloom で決める
      hanaState.open = 0;
      ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => (hanaState.open = self.progress),
        onLeave: () => (hanaState.open = 1),
      });
      scrubWords(q("[data-intro-text]"));

      fadeUp("[data-ring] > *", q("[data-ring]"), { stagger: 0.1 });
      fadeUp("[data-builder] > *", q("[data-builder]"), { stagger: 0.1 });
      fadeUp("[data-plan]", q("[data-plans]"), { stagger: 0.1 });
      fadeUp("[data-area] > *", q("[data-area]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
    },
    { scope: root }
  );

  const pickMonth = (i: number) => {
    setMonth(i);
    hanaState.month = i;
  };
  const cur = MONTHS[month];
  const sz = SIZES.find((s) => s.id === size)!;
  const wr = WRAPS.find((w) => w.id === wrap)!;

  const checkZip = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const raw = String(new FormData(e.currentTarget).get("zip")).replace(/[‐－ー−-]/g, "").replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
    if (!/^\d{7}$/.test(raw)) return setZip({ ok: false, text: "郵便番号は7桁の数字で入力してください（例：150-0001）" });
    // 東京23区（100〜179）と、川崎・横浜の一部（210〜216・220〜236）を配送エリアとする
    const head = Number(raw.slice(0, 3));
    const ok = (head >= 100 && head <= 179) || (head >= 210 && head <= 216) || (head >= 220 && head <= 236);
    setZip(ok ? { ok, text: `〒${raw.slice(0, 3)}-${raw.slice(3)} は、翌日お届けのエリアです。` } : { ok, text: `〒${raw.slice(0, 3)}-${raw.slice(3)} は、現在配送エリア外です。エリア拡大のお知らせを受け取れます。` });
  };

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="hanagoyomi" tone="light" />
      <main ref={root} className="relative z-1 font-jp text-[#3a2a2e]">
        <section className="flex min-h-svh flex-col justify-center gap-8 px-[7vw]" data-hero>
          <p className="font-serif text-[18px] tracking-[0.1em] text-[#d9577a] italic">Hanagoyomi — a calendar of flowers</p>
          <h1 className="font-mincho text-[clamp(44px,7.4vw,128px)] leading-[1.3] font-extrabold" data-title data-intro>
            季節を、
            <br />
            花束にして。
          </h1>
          <div className="flex max-w-[500px] flex-col gap-8 text-[16px] leading-[2] text-[#3a2a2e]/75" data-hero-sub>
            <p>花暦（はなごよみ）は、その月にいちばん美しい花を届ける、花の定期便です。</p>
            <Magnetic className="self-start">
              <a href="#builder" className="block rounded-full bg-[#d9577a] px-[34px] py-[18px] font-bold text-white shadow-[0_14px_40px_rgba(217,87,122,0.35)]">
                花束をつくる
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="flex min-h-[130svh] items-center px-[7vw]">
          <p className="max-w-[680px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-intro-text>
            つぼみが開くまでの数日を、待つ。花びらが一枚ずつ落ちていくのを、見送る。花のある暮らしは、時間がゆっくり流れる暮らしです。
          </p>
        </section>

        <section className="px-[7vw] py-[14vh]">
          <div className="grid items-center gap-12 lg:grid-cols-[auto_1fr]" data-ring>
            {/* 12ヶ月を時計のように並べた花暦 */}
            <div className="relative mx-auto aspect-square w-[min(84vw,440px)]">
              <div className="absolute inset-[12%] rounded-full border border-dashed border-[#3a2a2e]/15" />
              {MONTHS.map((mm, i) => {
                const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
                const on = i === month;
                return (
                  <button
                    key={mm.m}
                    onClick={() => pickMonth(i)}
                    aria-pressed={on}
                    aria-label={`${mm.m}月 ${mm.name}`}
                    className="absolute grid size-[14%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-serif text-[clamp(13px,1.6vw,17px)] transition-transform hover:scale-110"
                    style={{ left: `${50 + Math.cos(a) * 38}%`, top: `${50 + Math.sin(a) * 38}%` }}
                  >
                    {on && <motion.span layoutId="month-dot" className="absolute inset-0 rounded-full shadow-[0_8px_24px_rgba(58,42,46,0.2)]" style={{ background: mm.color }} transition={{ type: "spring", stiffness: 300, damping: 26 }} />}
                    <span className={`relative ${on ? "font-bold" : "opacity-60"}`}>{mm.m}</span>
                  </button>
                );
              })}
              <div className="absolute inset-[26%] grid place-items-center rounded-full bg-white/70 text-center backdrop-blur-[8px]">
                <AnimatePresence mode="wait">
                  <motion.div key={month} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: 0.3 }}>
                    <p className="font-serif text-[13px] italic opacity-60">{cur.m}月の花</p>
                    <p className="mt-1 font-mincho text-[clamp(24px,3.4vw,36px)] font-extrabold">{cur.name}</p>
                    <p className="text-[11px] opacity-50">{cur.kana}</p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            <div className={`p-[clamp(24px,3vw,40px)] ${panel}`}>
              <p className={eyebrow}>The calendar</p>
              <h2 className={h2}>花暦 — 12ヶ月の主役たち</h2>
              <AnimatePresence mode="wait">
                <motion.div key={month} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }}>
                  <p className="mt-8 text-[13px] tracking-[0.15em] text-[#d9577a]">花言葉</p>
                  <p className="mt-1 font-mincho text-[clamp(20px,2.2vw,28px)] font-semibold">「{cur.word}」</p>
                  <p className="mt-5 max-w-[420px] leading-[2] text-[#3a2a2e]/75">{cur.body}</p>
                </motion.div>
              </AnimatePresence>
              <p className="mt-8 text-[12px] text-[#3a2a2e]/50">※ 月を選ぶと、背景の花の色が変わります</p>
            </div>
          </div>
        </section>

        <Uranai month={month} />

        <section id="builder" className="px-[7vw] py-[14vh]">
          <div className={`grid gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1fr_1.1fr] ${panel}`} data-builder>
            {/* 選んだ内容から描く、花束のプレビュー */}
            <div className="flex flex-col items-center justify-end gap-6 rounded-[22px] bg-[#fbf1ef] p-8">
              <div className="relative flex h-[300px] w-full items-end justify-center">
                <motion.div className="absolute bottom-[112px] z-1 flex flex-wrap justify-center gap-0" animate={{ width: 80 + sz.n * 12 }} transition={{ type: "spring", stiffness: 200, damping: 20 }}>
                  <AnimatePresence>
                    {Array.from({ length: sz.n }, (_, i) => (
                      <motion.span
                        key={i}
                        className="-m-1.5 block rounded-full"
                        style={{
                          width: style === "モダン" ? 34 : 42,
                          height: style === "モダン" ? 34 : 42,
                          background: `radial-gradient(circle at 50% 50%, ${cur.inner} 0 18%, ${i % 3 === 2 && style !== "和" ? "#fff6f3" : cur.color} 20% 100%)`,
                          borderRadius: style === "和" ? "46% 54% 50% 50%" : "9999px",
                        }}
                        initial={{ scale: 0, y: 20 }}
                        animate={{ scale: 1, y: Math.sin(i * 1.7) * 6 }}
                        exit={{ scale: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 16, delay: i * 0.03 }}
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>
                <motion.div
                  className="relative h-[140px] w-[150px] [clip-path:polygon(0_0,100%_0,62%_100%,38%_100%)]"
                  animate={{ backgroundColor: wr.c }}
                  transition={{ duration: 0.4 }}
                />
                <span className="absolute bottom-[70px] h-3 w-14 rounded-full bg-[#d9577a]/70" />
              </div>
              <motion.div
                className="w-full max-w-[300px] rounded-[6px] border-l-4 bg-white p-5 shadow-[0_10px_30px_rgba(58,42,46,0.08)]"
                animate={{ borderColor: wr.id === "kinari" ? "#c9b79c" : wr.c }}
              >
                <p className="font-serif text-[11px] italic opacity-50">message card</p>
                <p className="mt-2 min-h-[3.4em] font-mincho text-[15px] leading-[1.8] whitespace-pre-wrap">{message || "（メッセージなし）"}</p>
              </motion.div>
            </div>

            <div className="flex flex-col gap-7">
              <div>
                <p className={eyebrow}>Build a bouquet</p>
                <h2 className={h2}>花束をつくる</h2>
                <p className="mt-2 text-[13px] text-[#3a2a2e]/60">主役は {cur.m}月の「{cur.name}」です</p>
              </div>
              <div>
                <p className="text-[13px] font-bold">サイズ</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {SIZES.map((s) => (
                    <button key={s.id} onClick={() => setSize(s.id)} className={`rounded-2xl border-2 py-3 transition-colors ${size === s.id ? "border-[#d9577a] bg-[#d9577a]/8" : "border-[#3a2a2e]/10"}`}>
                      <span className="block font-serif text-[22px]">{s.label}</span>
                      <span className="text-[12px] opacity-60">¥{s.price.toLocaleString()}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[13px] font-bold">スタイル</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {STYLES.map((s) => (
                    <button key={s} onClick={() => setStyle(s)} className={`relative rounded-full px-5 py-2 text-[14px] ${style === s ? "text-white" : "bg-[#3a2a2e]/5"}`}>
                      {style === s && <motion.span layoutId="hana-style" className="absolute inset-0 rounded-full bg-[#3a2a2e]" />}
                      <span className="relative">{s}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[13px] font-bold">
                  ラッピング <span className="ml-2 font-normal opacity-60">{wr.name}</span>
                </p>
                <div className="mt-3 flex gap-3">
                  {WRAPS.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => setWrap(w.id)}
                      aria-label={w.name}
                      className={`size-10 rounded-full border border-[#3a2a2e]/15 transition-[box-shadow] ${wrap === w.id ? "shadow-[0_0_0_3px_#fbf1ef,0_0_0_5px_#d9577a]" : ""}`}
                      style={{ background: w.c }}
                    />
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-2">
                <span className="flex justify-between text-[13px] font-bold">
                  メッセージカード
                  <span className={`font-normal ${message.length >= 60 ? "text-[#d9577a]" : "opacity-50"}`}>{message.length} / 60</span>
                </span>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 60))}
                  rows={3}
                  className="resize-none rounded-2xl border border-[#3a2a2e]/12 bg-white/70 p-4 font-mincho text-[15px] leading-[1.8] outline-none focus:border-[#d9577a]"
                />
              </label>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-[#3a2a2e]/10 pt-6">
                <AnimatePresence mode="popLayout">
                  <motion.strong key={sz.price} className="font-serif text-[40px]" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                    ¥{sz.price.toLocaleString()}
                    <small className="ml-1 font-jp text-[12px] opacity-60">税込・送料別</small>
                  </motion.strong>
                </AnimatePresence>
                <button className="rounded-full bg-[#d9577a] px-8 py-4 font-bold text-white">カートに入れる</button>
              </div>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-plans>
          <p className={eyebrow}>Subscription</p>
          <h2 className={`${h2} mb-12`}>花の定期便</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
            {PLANS.map((p) => (
              <motion.div key={p.name} className={`relative flex flex-col gap-3 p-8 ${panel} ${p.tag ? "border-[#d9577a]/60" : ""}`} whileHover={{ y: -8, rotate: -0.5 }} data-plan>
                {p.tag && <span className="absolute -top-3 left-8 rounded-full bg-[#d9577a] px-3 py-1 text-[12px] font-bold text-white">{p.tag}</span>}
                <h3 className="font-mincho text-[24px] font-semibold">{p.name}</h3>
                <p className="font-serif text-[40px]">
                  ¥{p.price.toLocaleString()}
                  <small className="ml-1 font-jp text-[12px] opacity-60">/ 月（送料込み）</small>
                </p>
                <p className="text-[14px] leading-[1.9] text-[#3a2a2e]/70">{p.body}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[10vh]">
          <div className={`mx-auto max-w-[760px] p-[clamp(24px,4vw,44px)] ${panel}`} data-area>
            <p className={eyebrow}>Delivery area</p>
            <h2 className="mt-3 font-mincho text-[clamp(24px,3vw,36px)] font-semibold">お届けできるか、調べる</h2>
            <form onSubmit={checkZip} className="mt-6 flex flex-wrap gap-3">
              <input
                name="zip"
                inputMode="numeric"
                placeholder="150-0001"
                aria-label="郵便番号"
                className="min-w-0 flex-1 rounded-full border border-[#3a2a2e]/15 bg-white/70 px-6 py-4 font-serif text-[18px] tracking-[0.1em] outline-none focus:border-[#d9577a]"
              />
              <button className="rounded-full bg-[#3a2a2e] px-8 py-4 font-bold text-white">調べる</button>
            </form>
            <AnimatePresence mode="wait">
              {zip && (
                <motion.p
                  key={zip.text}
                  className={`mt-5 rounded-2xl p-4 text-[14px] leading-[1.8] ${zip.ok ? "bg-[#cfe0c3]/60 text-[#2f5a3b]" : "bg-[#f6d2d8]/70 text-[#9b2f4a]"}`}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  {zip.ok ? "✿ " : ""}
                  {zip.text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="overflow-hidden py-[12vh]">
          <p className={`${eyebrow} px-[7vw]`}>Voices</p>
          <div className="mt-8 flex w-max animate-marquee gap-5 hover:[animation-play-state:paused]">
            {[...VOICES, ...VOICES].map((v, i) => (
              <figure key={i} className={`w-[min(80vw,340px)] shrink-0 p-7 ${panel}`}>
                <blockquote className="font-mincho leading-[2]">「{v.body}」</blockquote>
                <figcaption className="mt-4 text-[12px] text-[#d9577a]">{v.who}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>Questions</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[#3a2a2e]/15 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] text-[#3a2a2e]/70"
            iconClass="text-[28px] text-[#d9577a]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="font-mincho text-[clamp(34px,5.4vw,88px)] leading-[1.5] font-extrabold">
            来月は、
            <br />
            どんな花に会えるだろう。
          </h2>
          <Magnetic>
            <a href="#builder" className="block rounded-full bg-[#d9577a] px-[40px] py-[20px] font-bold text-white">
              花暦をはじめる
            </a>
          </Magnetic>
          <p className="text-[12px] text-[#3a2a2e]/50">※ 架空のフラワーショップです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
