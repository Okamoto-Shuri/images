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
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import { TIMES, yumoriState } from "./state";
import Soak from "./Soak";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const DAY = [
  { title: "朝湯", body: "山の端から差しこむ光が、湯の表面をゆっくり金色に変えていきます。まだ誰もいない露天で、一日をはじめる。" },
  { title: "昼下がり", body: "湯上がりは縁側で、川の音を聞きながら昼寝を。チェックアウトは12時なので、朝寝坊も歓迎です。" },
  { title: "夕暮れ", body: "空が茜から群青へ移ろう、いちばん短い時間。湯けむり越しに見る山の影が、日ごとに違う表情を見せます。" },
  { title: "夜", body: "灯籠に火が入り、湯面に揺れる。見上げれば、街では見えない数の星。露天風呂は深夜2時まで入れます。" },
];

const ROOMS = [
  { id: "hanare", name: "離れ「月見」", body: "専用の露天風呂がついた、一棟建ての離れ。2〜4名。", price: 42000, size: "72㎡" },
  { id: "honkan", name: "本館 和室「川音」", body: "川に面した12.5畳の和室。窓を開けると、せせらぎが聞こえます。", price: 26000, size: "38㎡" },
  { id: "washitsu", name: "和洋室「山霞」", body: "ベッドと畳の小上がり。三世代のご旅行にも。", price: 31000, size: "52㎡" },
];

const DINNER = [
  { id: "ume", name: "梅", add: 0, body: "旬の山菜と川魚の会席、全9品" },
  { id: "take", name: "竹", add: 5500, body: "梅に、飛騨牛の朴葉焼きを添えて" },
  { id: "matsu", name: "松", add: 11000, body: "竹に、季節の特選一品と地酒の飲み比べ" },
];

const FAQ = [
  { q: "日帰り入浴はできますか？", a: "11:00〜15:00 のあいだ、大浴場と露天風呂を日帰りでご利用いただけます（大人 1,500円）。" },
  { q: "タトゥーがあっても入れますか？", a: "大浴場ではカバーシールをお使いください。離れの専用露天風呂は、そのままご入浴いただけます。" },
  { q: "駅からの送迎はありますか？", a: "最寄り駅から無料の送迎車を、14:00〜18:00 のあいだ30分ごとに運行しています。" },
  { q: "子ども料金はいくらですか？", a: "小学生は大人料金の70%、未就学児は食事と布団なしで無料です。" },
];

const eyebrow = "font-serif text-[15px] italic tracking-[0.1em] text-[#e8b86b]";
const h2 = "mt-3 font-mincho text-[clamp(30px,4.2vw,58px)] leading-[1.45] font-semibold";
const panel = "rounded-[18px] border border-white/10 bg-[#0f1a1c]/72 backdrop-blur-[14px]";
const shadow = "[text-shadow:0_2px_24px_rgba(0,0,0,0.35)]";

// 各時間帯の時刻（分）。スクロールに合わせて間を補間して時計を進める
const MINUTES = TIMES.map((t) => {
  const [h, m] = t.clock.split(":").map(Number);
  return h * 60 + m;
});

function Counter({ value, set, min, max, label }: { value: number; set: (n: number) => void; min: number; max: number; label: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[14px]">{label}</span>
      <div className="flex items-center gap-3">
        <button onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} className="size-9 rounded-full border border-white/20 disabled:opacity-30" aria-label={`${label}を減らす`}>
          −
        </button>
        <span className="w-6 text-center font-serif text-[20px]">{value}</span>
        <button onClick={() => set(Math.min(max, value + 1))} disabled={value >= max} className="size-9 rounded-full border border-white/20 disabled:opacity-30" aria-label={`${label}を増やす`}>
          +
        </button>
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [minute, setMinute] = useState(MINUTES[0]);
  const [phase, setPhase] = useState(0);
  const [room, setRoom] = useState(0);
  const [days, setDays] = useState<{ label: string; wd: string; weekend: boolean }[]>([]);
  const [day, setDay] = useState(0);
  const [nights, setNights] = useState(1);
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [dinner, setDinner] = useState(1);

  // 宿泊日は、ブラウザの今日から7日ぶんを出す（サーバーとの食い違いを避けてマウント後に作る）
  useEffect(() => {
    const now = new Date();
    setDays(
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1);
        const w = d.getDay();
        return { label: `${d.getMonth() + 1}/${d.getDate()}`, wd: "日月火水木金土"[w], weekend: w === 5 || w === 6 };
      })
    );
  }, []);

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.12, duration: 1.4, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 1 });

      // 1日のセクションを通過するあいだに、朝から夜へ時間が進む。以降のページは夜のまま
      yumoriState.time = 0;
      ScrollTrigger.create({
        trigger: "[data-day]",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const t = self.progress * 3;
          yumoriState.time = t;
          const i = Math.min(2, Math.floor(t));
          setMinute(Math.round(MINUTES[i] + (MINUTES[i + 1] - MINUTES[i]) * (t - i)));
          setPhase(Math.min(3, Math.round(t)));
        },
        onLeave: () => (yumoriState.time = 3),
        onLeaveBack: () => (yumoriState.time = 0),
      });

      fadeUp("[data-room]", q("[data-rooms]"), { stagger: 0.1 });
      fadeUp("[data-book] > *", q("[data-book]"), { stagger: 0.1 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      countUp(root.current!);
    },
    { scope: root }
  );

  const rm = ROOMS[room];
  const dn = DINNER[dinner];
  const d = days[day];
  // 金・土の宿泊は20%増し。子どもは大人の70%
  const perAdult = Math.round(((rm.price + dn.add) * (d?.weekend ? 1.2 : 1)) / 100) * 100;
  const total = Math.round((perAdult * adults + perAdult * 0.7 * kids) * nights);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="yumori" />
      <main ref={root} className="relative z-1 font-jp text-[#f5efe4]">
        <section className="flex min-h-svh flex-col items-center justify-center gap-6 px-[7vw] text-center">
          <p className={`${eyebrow} ${shadow}`}>Onsen Ryokan Yumori — since 1896</p>
          <h1 className={`font-mincho text-[clamp(72px,14vw,220px)] leading-[1.1] font-extrabold tracking-[0.1em] ${shadow}`} data-title data-intro>
            湯守
          </h1>
          <div className={`flex flex-col items-center gap-8 ${shadow}`} data-hero-sub>
            <p className="font-mincho text-[clamp(18px,2vw,26px)]">朝から夜へ、湯けむりの一日。</p>
            <Magnetic>
              <a href="#book" className="block rounded-full bg-[#e8b86b] px-[34px] py-[16px] font-bold text-[#0f1a1c] [text-shadow:none]">
                空室を見る
              </a>
            </Magnetic>
          </div>
        </section>

        <section className="relative h-[460svh]" data-day>
          <div className="sticky top-0 flex h-svh flex-col justify-end px-[7vw] pb-[14vh]">
            <div className="flex flex-wrap items-end justify-between gap-8">
              <div className={`max-w-[480px] ${shadow}`}>
                <p className="font-grotesk text-[clamp(56px,8vw,120px)] leading-none font-light tabular-nums">
                  {String(Math.floor(minute / 60)).padStart(2, "0")}
                  <span className="animate-blink-slow">:</span>
                  {String(minute % 60).padStart(2, "0")}
                </p>
                <AnimatePresence mode="wait">
                  <motion.div key={phase} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.5 }}>
                    <h2 className="mt-4 font-mincho text-[clamp(28px,3.4vw,44px)] font-semibold">{DAY[phase].title}</h2>
                    <p className="mt-4 leading-[2] opacity-90">{DAY[phase].body}</p>
                  </motion.div>
                </AnimatePresence>
              </div>
              <ol className="flex gap-2">
                {TIMES.map((t, i) => (
                  <li
                    key={t.key}
                    className={`grid size-12 place-items-center rounded-full border font-mincho text-[18px] backdrop-blur-[6px] transition-colors duration-500 ${phase === i ? "border-[#e8b86b] bg-[#e8b86b] text-[#0f1a1c]" : "border-white/30 bg-black/10"}`}
                  >
                    {t.label}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <Soak />

        <section className="px-[7vw] py-[14vh]" data-rooms>
          <p className={eyebrow}>Rooms</p>
          <h2 className={`${h2} mb-12`}>客室を選ぶ</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
            {ROOMS.map((r, i) => (
              <motion.button
                key={r.id}
                onClick={() => setRoom(i)}
                aria-pressed={room === i}
                whileHover={{ y: -6 }}
                className={`relative flex flex-col gap-3 p-8 text-left ${panel} ${room === i ? "border-[#e8b86b]/70" : ""}`}
                data-room
              >
                {room === i && <motion.span layoutId="yumori-room" className="absolute top-6 right-6 size-3 rounded-full bg-[#e8b86b]" />}
                <span className="font-serif text-[13px] italic opacity-60">{r.size}</span>
                <h3 className="font-mincho text-[24px] font-semibold">{r.name}</h3>
                <p className="text-[14px] leading-[1.9] opacity-75">{r.body}</p>
                <p className="mt-auto pt-3 font-serif text-[28px] text-[#e8b86b]">
                  ¥{r.price.toLocaleString()}
                  <small className="ml-1 font-jp text-[12px] opacity-70">〜 / 1名（1泊2食）</small>
                </p>
              </motion.button>
            ))}
          </div>
        </section>

        <section id="book" className="px-[7vw] py-[14vh]">
          <div className={`grid gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-[1.2fr_1fr] ${panel}`} data-book>
            <div className="flex flex-col gap-7">
              <div>
                <p className={eyebrow}>Reservation</p>
                <h2 className={h2}>宿泊料金を計算する</h2>
              </div>
              <div>
                <p className="text-[13px] font-bold">チェックイン</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {days.map((x, i) => (
                    <button
                      key={x.label}
                      onClick={() => setDay(i)}
                      className={`flex w-[62px] flex-col items-center rounded-2xl border py-2 transition-colors ${day === i ? "border-[#e8b86b] bg-[#e8b86b] text-[#0f1a1c]" : "border-white/15"}`}
                    >
                      <span className="font-serif text-[16px]">{x.label}</span>
                      <span className={`text-[11px] ${x.weekend && day !== i ? "text-[#e8b86b]" : "opacity-70"}`}>{x.wd}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <Counter label="泊数" value={nights} set={setNights} min={1} max={5} />
                <Counter label="大人" value={adults} set={setAdults} min={1} max={6} />
                <Counter label="小学生" value={kids} set={setKids} min={0} max={4} />
              </div>
              <div>
                <p className="text-[13px] font-bold">夕食の会席</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {DINNER.map((x, i) => (
                    <button key={x.id} onClick={() => setDinner(i)} className={`rounded-2xl border px-3 py-3 text-left transition-colors ${dinner === i ? "border-[#e8b86b] bg-[#e8b86b]/12" : "border-white/15"}`}>
                      <span className="block font-mincho text-[22px] font-semibold">{x.name}</span>
                      <span className="text-[11px] leading-[1.6] opacity-70">{x.body}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-col justify-between gap-8 rounded-[14px] bg-[#f5efe4] p-8 text-[#0f1a1c]">
              <div>
                <p className="font-mincho text-[22px] font-semibold">{rm.name}</p>
                <p className="mt-2 text-[14px] opacity-70">
                  {d ? `${d.label}（${d.wd}）` : "—"} から {nights}泊 · 大人{adults}名{kids ? `・小学生${kids}名` : ""} · 会席「{dn.name}」
                </p>
                {d?.weekend && <p className="mt-3 inline-block rounded-full bg-[#e8b86b]/30 px-3 py-1 text-[12px] font-bold">週末料金（+20%）</p>}
              </div>
              <div>
                <p className="text-[13px] opacity-60">合計（税・サービス料込み）</p>
                <AnimatePresence mode="popLayout">
                  <motion.p key={total} className="font-serif text-[clamp(40px,4.6vw,60px)]" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }}>
                    ¥{total.toLocaleString()}
                  </motion.p>
                </AnimatePresence>
                <p className="text-[12px] opacity-60">大人1名1泊あたり ¥{perAdult.toLocaleString()} · 入湯税別</p>
                <button className="mt-6 w-full rounded-full bg-[#0f1a1c] py-4 font-bold text-[#f5efe4]">この内容で予約へ進む</button>
              </div>
            </div>
          </div>
        </section>

        <section className="px-[7vw] py-[12vh]">
          <p className={eyebrow}>The spring</p>
          <h2 className={`${h2} mb-12`}>源泉かけ流しの湯</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-5">
            {[
              { to: 62, unit: "℃", k: "源泉の温度" },
              { to: 480, unit: "L/分", k: "湧出量" },
              { to: 8.9, dec: 1, unit: "pH", k: "とろみのあるアルカリ性" },
              { to: 130, unit: "年", k: "湯を守りつづけて" },
            ].map((s) => (
              <div key={s.k} className={`p-7 ${panel}`}>
                <p className="font-serif text-[56px] leading-none text-[#e8b86b]">
                  <span data-to={s.to} data-dec={s.dec ?? 0}>
                    0
                  </span>
                  <small className="ml-1 font-jp text-[15px] text-[#f5efe4]">{s.unit}</small>
                </p>
                <p className="mt-3 text-[13px] opacity-75">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <div className={`p-[clamp(24px,4vw,48px)] ${panel}`}>
            <p className={eyebrow}>Questions</p>
            <h2 className={`${h2} mb-8`}>よくあるご質問</h2>
            <Accordion
              items={FAQ}
              dataAttr="data-faq"
              itemClass="border-t border-white/15 last:border-b"
              buttonClass="py-6 font-mincho text-[18px] font-semibold"
              bodyClass="pb-7 leading-[1.9] opacity-80"
              iconClass="text-[28px] text-[#e8b86b]"
            />
          </div>
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className={`font-mincho text-[clamp(34px,5.4vw,84px)] leading-[1.5] font-extrabold ${shadow}`}>
            今夜も、
            <br />
            湯を沸かして待っています。
          </h2>
          <Magnetic>
            <a href="#book" className="block rounded-full bg-[#e8b86b] px-[40px] py-[20px] font-bold text-[#0f1a1c]">
              空室を見る
            </a>
          </Magnetic>
          <p className="text-[12px] opacity-60">※ 架空の温泉旅館です</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
