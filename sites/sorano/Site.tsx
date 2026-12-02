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
import { AMENITY_FLOORS, FLOORS, PLAN_FLOOR, SHOT, soranoState } from "./state";
import Elevator from "./Elevator";
import { PLANS } from "./data";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STEPS = [
  { n: "01", title: "揺れを、受け流す", body: "地下の積層ゴムが地震の揺れを吸収する免震構造。地面が揺れても、建物はゆっくりと大きく動くだけ。上階でも家具の転倒リスクを大きく抑えます。", floor: -1 },
  { n: "02", title: "暮らしを、ひろげる", body: "3階にはコワーキングラウンジとキッズルーム。リモートワークの日も、家の外にもうひとつの居場所があります。", floor: 1 },
  { n: "03", title: "空を、切りとる", body: "角住戸は二面採光のワイドサッシ。天井高 2.7m のリビングから、晴れた日は富士山まで見渡せます。", floor: 11 },
];

const AMENITIES = [
  { name: "スカイラウンジ", en: "SKY LOUNGE", body: "最上階は住む人だけのラウンジ。夕暮れには、富士山の向こうに沈む太陽を眺めながら一杯。", tag: "夕景・バーカウンター" },
  { name: "ゲストスイート", en: "GUEST SUITE", body: "家族や友人が泊まれるホテル仕様の客室。1泊 6,000円から、アプリで予約できます。", tag: "2室・予約制" },
  { name: "コワーキング", en: "CO-WORKING", body: "個室ブース12席とオープン席。Wi-Fi と複合機つき。キッズルームの隣なので、子どもを見ながら働けます。", tag: "7:00〜23:00" },
  { name: "ガーデンロビー", en: "GARDEN LOBBY", body: "2層吹き抜けのロビーは、隣の公園の緑を借景に。コンシェルジュが宅配や来客の対応をします。", tag: "コンシェルジュ常駐" },
];

const VIEWS = [
  { max: 12, name: "公園の緑", body: "目の前に広がる公園の木々。昼の光に、季節ごとの緑が映えます。", hour: 10.5 },
  { max: 27, name: "街の灯り", body: "夜は、駅前から湾岸までの街の灯りが足元に広がります。", hour: 20.4 },
  { max: 45, name: "富士と海", body: "夕方は、東京湾の向こう、富士山の稜線に太陽が沈みます。空がいちばん近い階です。", hour: 17.45 },
];

const SPECS = [
  { k: "所在地", v: "東京都江東区（架空）" },
  { k: "交通", v: "「空乃駅」徒歩4分" },
  { k: "総戸数", v: "412戸" },
  { k: "構造", v: "RC造 地上45階・地下2階（免震）" },
  { k: "竣工", v: "2028年3月（予定）" },
];

const FAQ = [
  { q: "モデルルームは予約が必要ですか？", a: "はい。ご案内の質を保つため、完全予約制です。オンラインでのご案内（約60分）も選べます。" },
  { q: "管理費と修繕積立金はいくらですか？", a: "2LDK（64.8㎡）で、管理費が月額 21,400円、修繕積立金が月額 9,800円の予定です。" },
  { q: "ペットは飼えますか？", a: "小型犬・猫を2匹まで飼えます。1階には足洗い場とペット用のエレベーターを備えます。" },
  { q: "住宅ローン控除は使えますか？", a: "省エネ基準適合住宅のため、控除の対象になる見込みです。詳しくはモデルルームで税理士によるご相談を承ります。" },
];

const DATES = ["10/4 土", "10/5 日", "10/11 土", "10/12 日", "10/13 月祝"];
const TIMES = ["10:00", "13:00", "16:00"];

const eyebrow = "font-grotesk text-[12px] font-semibold tracking-[0.3em] text-[#d9a05b]";
const h2 = "mt-4 font-mincho text-[clamp(30px,4.2vw,60px)] leading-[1.45] font-semibold";
const panel = "rounded-[6px] border border-white/60 bg-white/78 text-[#1b2735] shadow-[0_30px_80px_rgba(15,25,45,0.18)] backdrop-blur-[14px]";
const onSky = "[text-shadow:0_1px_28px_rgba(10,20,40,0.3)]";
const yen = (man: number) => (man >= 10000 ? `${Math.floor(man / 10000)}億${man % 10000 ? (man % 10000).toLocaleString() + "万" : ""}円` : `${man.toLocaleString()}万円`);
const group3 = (f: number) => Math.min(FLOORS - 1, Math.floor((f - 1) / 3));

/** 時刻の呼び名 */
function timeLabel(h: number) {
  if (h < 4.8) return "深夜";
  if (h < 6.3) return "夜明け";
  if (h < 10) return "朝";
  if (h < 15) return "昼";
  if (h < 17) return "午後";
  if (h < 18.4) return "夕暮れ";
  if (h < 19.6) return "宵";
  return "夜";
}

/** 画面の右上に出す、いまの空の時刻。Scene が書く clock を毎フレーム読み、文字色の明暗も切り替える */
function SkyClock({ main }: { main: React.RefObject<HTMLElement | null> }) {
  const time = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const h = soranoState.clock;
      const hh = Math.floor(h);
      const mm = Math.floor((h - hh) * 60);
      if (time.current) time.current.textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
      if (label.current) label.current.textContent = timeLabel(h);
      // 太陽（または月）が 1日の弧のどこにいるか
      if (dot.current) {
        const a = ((h - 5) / 14) * Math.PI;
        const day = h > 5 && h < 19;
        dot.current.style.transform = day ? `translate(${-Math.cos(a) * 17}px, ${-Math.sin(a) * 14}px)` : "translate(0px, -8px)";
        dot.current.style.background = day ? "#f2b766" : "#dfe6f5";
      }
      const dark = h < 6.1 || h > 17;
      if (main.current && main.current.dataset.dark !== String(dark)) main.current.dataset.dark = String(dark);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [main]);
  return (
    <div className="pointer-events-none fixed top-[18px] right-5 z-101 flex items-center gap-3 rounded-full border border-white/40 bg-white/55 py-2 pr-4 pl-3 font-grotesk text-[#111] backdrop-blur-[14px]">
      <span className="relative h-[20px] w-[40px] overflow-hidden">
        <span className="absolute inset-x-0 bottom-0 h-px bg-[#111]/25" />
        <span ref={dot} className="absolute bottom-[-4px] left-[16px] h-2 w-2 rounded-full transition-[background-color] duration-700" />
      </span>
      <span ref={time} className="text-[15px] font-bold tabular-nums">
        05:15
      </span>
      <span ref={label} className="text-[11px] tracking-[0.1em] opacity-70 max-sm:hidden">
        夜明け
      </span>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [amenity, setAmenity] = useState(0);
  const [plan, setPlan] = useState(1);
  const [room, setRoom] = useState(-1);
  const [floor, setFloor] = useState(38);
  const [down, setDown] = useState(1000);
  const [rate, setRate] = useState(0.8);
  const [years, setYears] = useState(35);
  const [date, setDate] = useState(DATES[0]);
  const [time, setTime] = useState(TIMES[1]);
  const [booked, setBooked] = useState(false);

  const view = VIEWS.find((v) => floor <= v.max)!;

  useGSAP(
    () => {
      const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T>(s)!;
      charsIn("[data-title]", { stagger: 0.06, duration: 1.2, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.12, delay: 0.9 });
      gsap.from("[data-fact]", { opacity: 0, y: 16, stagger: 0.08, delay: 1.3 });
      scrubWords(q("[data-intro-text]"));

      Object.assign(soranoState, { explode: 0, floor: -1, mark: -1, quake: 0, shot: 0, sub: 0, plan: 1, room: -1 });

      // 共用施設：縦スクロールでカードを横に流す（ピン留めで後ろのセクションの位置が変わるので、先に作る）
      const amenitySec = q("[data-amenity]");
      const track = q("[data-amenity-track]");
      horizontalScroll(amenitySec, track);
      const amenityEnd = () => `+=${track.scrollWidth - window.innerWidth}`;

      // 各セクションの範囲だけを測り、3D への反映は sync でまとめて行う。
      // トリガーごとの onToggle に任せると、一気にスクロールしたときに状態が取り残されるため
      const shots = [...root.current!.querySelectorAll<HTMLElement>("[data-shot]")].map((el) => ({
        shot: Number(el.dataset.shot),
        st: ScrollTrigger.create({
          trigger: el,
          start: el === amenitySec || el.dataset.shot === "0" ? "top top" : "top 55%",
          end: el === amenitySec ? amenityEnd : "bottom 55%",
        }),
      }));
      const structure = ScrollTrigger.create({ trigger: "[data-structure]", start: "top top", end: "bottom bottom" });
      const amenity = ScrollTrigger.create({ trigger: amenitySec, start: "top top", end: amenityEnd });
      const plan = ScrollTrigger.create({ trigger: "[data-plan]", start: "top 55%", end: "bottom 45%" });
      const within = (st: ScrollTrigger, y: number) => y >= st.start && y <= st.end;
      const progress = (st: ScrollTrigger, y: number) => gsap.utils.clamp(0, 1, (y - st.start) / Math.max(1, st.end - st.start));

      const sync = (y: number) => {
        const s = soranoState;
        // セクションに入るとカメラのカットと時刻が切り替わる
        let cur = shots[0];
        for (const c of shots) if (y >= c.st.start) cur = c;
        s.shot = cur.shot;
        s.sub = progress(cur.st, y);

        // 構造：通過するあいだ、各階が上下に離れていく。1つめは揺れを見せる
        s.explode = 0;
        s.quake = 0;
        s.floor = -1;
        if (within(structure, y)) {
          const pr = progress(structure, y);
          const i = Math.min(STEPS.length - 1, Math.floor(pr * STEPS.length));
          setStep(i);
          s.explode = gsap.utils.clamp(0, 1, (pr - 0.28) * 2.4);
          s.floor = STEPS[i].floor;
          s.quake = i === 0 ? 1 : 0;
        }
        // 共用施設：いま見ているカードの階を光らせる
        s.mark = -1;
        if (within(amenity, y)) {
          const i = Math.min(AMENITIES.length - 1, Math.round(progress(amenity, y) * (AMENITIES.length - 1)));
          setAmenity(i);
          s.mark = group3(AMENITY_FLOORS[i]);
        }
        // 間取り：このセクションにいるあいだ、1つの階を引き出して中を見せる
        if (within(plan, y)) s.floor = PLAN_FLOOR;
      };
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => sync(self.scroll()), onRefresh: (self) => sync(self.scroll()) });
      sync(window.scrollY);

      fadeUp("[data-plan-box] > *", q("[data-plan-box]"), { stagger: 0.1 });
      fadeUp("[data-view] > *", q("[data-view]"), { stagger: 0.1 });
      fadeUp("[data-loan] > *", q("[data-loan]"), { stagger: 0.1 });
      fadeUp("[data-sunset]", q("[data-sunset]"));
      fadeUp("[data-stat]", q("[data-stats]"), { stagger: 0.08 });
      fadeUp("[data-spec]", q("[data-specs]"), { stagger: 0.06 });
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      fadeUp("[data-visit] > *", q("[data-visit]"), { stagger: 0.08 });
      countUp(root.current!);
    },
    { scope: root }
  );

  const p = PLANS[plan];
  // 3階から1フロア上がるごとに 0.6% ずつ価格が上がる
  const price = Math.round((p.price * (1 + (floor - 3) * 0.006)) / 10) * 10;
  const loan = Math.max(0, price - down) * 10000;
  const r = rate / 100 / 12;
  const n = years * 12;
  const monthly = loan === 0 ? 0 : r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n));

  const pickFloor = (f: number) => {
    setFloor(f);
    soranoState.viewFloor = f;
    soranoState.viewHour = VIEWS.find((v) => f <= v.max)!.hour;
  };
  const pickPlan = (i: number) => {
    setPlan(i);
    setRoom(-1);
    soranoState.plan = i;
    soranoState.room = -1;
  };
  const hoverRoom = (i: number) => {
    setRoom(i);
    soranoState.room = i;
  };

  // 初期値を 3D 側にも渡す
  useEffect(() => {
    soranoState.viewFloor = floor;
    soranoState.viewHour = view.hour;
    // 初回だけでよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="sorano" tone="light" />
      <SkyClock main={root} />
      <main ref={root} data-dark="true" className="group/sky relative z-1 font-jp text-[#1b2735] transition-colors duration-700 data-[dark=true]:text-[#f7f3ec]">
        {/* ---------------- HERO ---------------- */}
        <section data-shot={SHOT.hero} className={`relative flex min-h-svh flex-col justify-center gap-8 px-[7vw] ${onSky}`}>
          <p className={eyebrow}>SORANO RESIDENCE — 45F TOWER</p>
          <h1 className="font-mincho text-[clamp(44px,7.4vw,128px)] leading-[1.3] font-extrabold" data-title>
            空に、
            <br />
            いちばん近い住まい。
          </h1>
          <div className="flex max-w-[460px] flex-col gap-8 text-[16px] leading-[2]" data-hero-sub>
            <p className="opacity-85">空乃レジデンスは、駅徒歩4分に建つ地上45階の免震タワー。第1期 販売予定価格 5,980万円〜。</p>
            <div className="flex flex-wrap items-center gap-5">
              <Magnetic>
                <a href="#visit" className="block rounded-full bg-[#1f3a5f] px-[34px] py-[18px] font-bold text-white shadow-[0_14px_40px_rgba(31,58,95,0.35)]">
                  モデルルームを予約
                </a>
              </Magnetic>
              <a href="#plan" className="border-b border-current/40 pb-1 text-[14px] font-bold">
                間取りを見る
              </a>
            </div>
          </div>
          <ul className="right-[7vw] bottom-[92px] left-[7vw] grid sm:absolute grid-cols-2 gap-x-8 gap-y-4 border-t border-current/20 pt-5 font-grotesk sm:grid-cols-4">
            {[
              ["4", "分", "空乃駅 徒歩"],
              ["45", "F", "地上45階建て"],
              ["412", "戸", "総戸数"],
              ["2028", "", "3月 竣工予定"],
            ].map(([v, u, k]) => (
              <li key={k} data-fact className="flex items-baseline gap-3">
                <span className="text-[26px] font-bold">
                  {v}
                  <small className="ml-0.5 text-[13px]">{u}</small>
                </span>
                <span className="font-jp text-[12px] opacity-70">{k}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------------- INTRO ---------------- */}
        <section data-shot={SHOT.intro} className={`flex min-h-[130svh] flex-col justify-center gap-10 px-[7vw] ${onSky}`}>
          <p className={eyebrow}>A DAY IN THE SKY</p>
          <p className="max-w-[680px] font-mincho text-[clamp(22px,2.8vw,40px)] leading-[2] font-semibold" data-intro-text>
            朝は光で目が覚めて、夜は街の灯りを眺めながら眠る。窓の外の景色も、住まいの一部だと考えました。
          </p>
          <p className="max-w-[420px] text-[14px] leading-[2] opacity-75">スクロールすると、空乃の一日が夜明けから夜へと進みます。右上の時計が、いまの空の時刻です。</p>
        </section>

        {/* ---------------- STRUCTURE ---------------- */}
        <section data-shot={SHOT.structure} className="relative h-[330svh]" data-structure>
          <div className="sticky top-0 flex h-svh items-center px-[7vw] max-sm:items-end max-sm:pb-[88px]">
            <div className={`w-[min(100%,460px)] p-[clamp(24px,3vw,40px)] ${panel}`}>
              <p className={eyebrow}>STRUCTURE</p>
              <div className="mt-6 flex gap-2">
                {STEPS.map((s, i) => (
                  <span key={s.n} className="h-1 flex-1 overflow-hidden rounded-full bg-[#1f3a5f]/10">
                    <motion.span className="block h-full bg-[#d9a05b]" animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.5 }} />
                  </span>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={step} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.45 }}>
                  <p className="mt-8 font-grotesk text-[64px] leading-none font-bold text-[#1f3a5f]/15">{STEPS[step].n}</p>
                  <h2 className="mt-2 font-mincho text-[clamp(28px,3.4vw,46px)] font-semibold">{STEPS[step].title}</h2>
                  <p className="mt-5 leading-[2] text-[#1b2735]/75">{STEPS[step].body}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* ---------------- AMENITY ---------------- */}
        <section data-shot={SHOT.amenity} data-amenity className="relative h-svh overflow-hidden">
          <div className={`absolute top-[12vh] left-[7vw] ${onSky}`}>
            <p className={eyebrow}>SHARED AMENITIES</p>
            <h2 className="mt-3 font-mincho text-[clamp(26px,3.2vw,44px)] leading-[1.5] font-semibold">空の上にも、足もとにも。</h2>
            <p className="mt-2 text-[13px] opacity-75">
              いま見ている施設の階が、タワーの上で光ります。
              <span className="ml-2 font-grotesk font-bold">{String(AMENITY_FLOORS[amenity]).padStart(2, "0")}F</span>
            </p>
          </div>
          <div data-amenity-track className="absolute bottom-[10vh] left-0 flex gap-6 pr-[7vw] pl-[7vw] will-change-transform">
            {AMENITIES.map((a, i) => (
              <article key={a.en} className={`flex w-[min(78vw,400px)] shrink-0 flex-col gap-4 p-7 transition-[opacity,translate] duration-500 ${panel} ${amenity === i ? "" : "translate-y-3 opacity-55"}`}>
                <div className="flex items-baseline justify-between">
                  <span className="font-grotesk text-[52px] leading-none font-bold text-[#1f3a5f]">
                    {AMENITY_FLOORS[i]}
                    <small className="ml-1 text-[18px]">F</small>
                  </span>
                  <span className="font-grotesk text-[11px] tracking-[0.25em] text-[#d9a05b]">{a.en}</span>
                </div>
                <h3 className="font-mincho text-[24px] font-semibold">{a.name}</h3>
                <p className="text-[14px] leading-[1.9] text-[#1b2735]/75">{a.body}</p>
                <span className="self-start rounded-full bg-[#1f3a5f]/6 px-3 py-1 text-[12px] font-bold text-[#1f3a5f]">{a.tag}</span>
              </article>
            ))}
            <div className="w-[45vw] shrink-0" />
          </div>
        </section>

        {/* ---------------- PLAN ---------------- */}
        <section id="plan" data-shot={SHOT.plan} data-plan className="flex min-h-[130svh] items-center px-[7vw] py-[14vh]">
          <div className={`grid w-full max-w-[640px] gap-8 p-[clamp(20px,3.4vw,44px)] ${panel}`} data-plan-box>
            <div>
              <p className={eyebrow}>FLOOR PLAN</p>
              <h2 className={h2}>間取りを選ぶ</h2>
              <p className="mt-3 text-[14px] leading-[1.9] text-[#1b2735]/70">タワーから引き出した28階に、選んだ間取りの壁が立ち上がります。</p>
              <div className="mt-6 flex gap-2">
                {PLANS.map((pl, i) => (
                  <button key={pl.id} onClick={() => pickPlan(i)} className={`relative rounded-full px-6 py-2.5 font-grotesk text-[15px] font-bold ${plan === i ? "text-white" : "bg-[#1f3a5f]/6"}`}>
                    {plan === i && <motion.span layoutId="sorano-plan" className="absolute inset-0 rounded-full bg-[#1f3a5f]" />}
                    <span className="relative">{pl.id}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid place-items-center rounded-[4px] bg-[#f4f1ec] p-5">
              <svg viewBox="-2 -2 104 74" className="w-full max-w-[520px]" onMouseLeave={() => hoverRoom(-1)}>
                <AnimatePresence mode="popLayout">
                  {p.rooms.map(([x, y, w, h, name], i) => (
                    <motion.g
                      key={`${p.id}-${name}`}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ delay: i * 0.05 }}
                      style={{ transformOrigin: `${x + w / 2}px ${y + h / 2}px` }}
                      onMouseEnter={() => hoverRoom(i)}
                      className="cursor-pointer"
                    >
                      <rect x={x} y={y} width={w} height={h} className={`stroke-[#1f3a5f] transition-colors ${room === i ? "fill-[#d9a05b]/35" : "fill-white"}`} strokeWidth={0.8} />
                      <text x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="middle" className="pointer-events-none fill-[#1b2735] text-[3.4px] font-bold">
                        {name}
                      </text>
                    </motion.g>
                  ))}
                </AnimatePresence>
                <path d="M100 8 L104 8 M100 26 L104 26" className="stroke-[#d9a05b]" strokeWidth={1.2} />
              </svg>
            </div>
            <dl className="grid grid-cols-3 gap-6">
              <div>
                <dt className="text-[12px] opacity-60">専有面積</dt>
                <dd className="mt-1 font-grotesk text-[28px] font-bold">
                  {p.area}
                  <small className="ml-1 text-[13px]">㎡</small>
                </dd>
              </div>
              <div>
                <dt className="text-[12px] opacity-60">予定価格</dt>
                <dd className="mt-2 font-grotesk text-[18px] font-bold">{yen(p.price)}〜</dd>
              </div>
              <div>
                <dt className="text-[12px] opacity-60">こんな方に</dt>
                <dd className="mt-2 text-[14px] font-bold">{p.for}</dd>
              </div>
            </dl>
            <p className="-mt-3 text-[12px] leading-[1.9] text-[#1b2735]/55">※ 図面は概略です。部屋にカーソルを合わせると、3D の床も光ります。</p>
          </div>
        </section>

        {/* ---------------- VIEW ---------------- */}
        <section data-shot={SHOT.view} className="flex min-h-[150svh] items-center px-[7vw] py-[14vh]">
          <div className={`w-full max-w-[520px] p-[clamp(24px,3vw,40px)] ${panel}`} data-view>
            <p className={eyebrow}>VIEW</p>
            <h2 className={h2}>階数で、景色が変わる</h2>
            <p className="mt-3 text-[14px] leading-[1.9] text-[#1b2735]/70">エレベーターで上がってみてください。扉がひらくと、その階の窓から西を見た景色です。</p>
            <div className="mt-8 flex items-end justify-between">
              <p className="font-grotesk text-[64px] leading-none font-bold text-[#1f3a5f]">
                {floor}
                <small className="ml-1 text-[20px]">F</small>
              </p>
              <AnimatePresence mode="wait">
                <motion.p key={view.name} className="rounded-full bg-[#d9a05b]/15 px-4 py-1.5 text-[14px] font-bold text-[#9a6a2c]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {view.name}
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="mt-6">
              <Elevator floor={floor} onFloor={pickFloor} />
            </div>
            <div className="mt-2 flex justify-between font-grotesk text-[11px] opacity-50">
              {VIEWS.map((v) => (
                <button key={v.name} onClick={() => pickFloor(v.max - 4)} className="hover:opacity-100">
                  {v.name}
                </button>
              ))}
            </div>
            <p className="mt-4 min-h-[3.6em] leading-[1.9] text-[#1b2735]/75">{view.body}</p>
            <div className="mt-6 flex items-baseline justify-between border-t border-[#1f3a5f]/10 pt-6">
              <span className="text-[13px] opacity-60">
                {p.id} · {floor}階の予定価格
              </span>
              <strong className="font-grotesk text-[30px]">{yen(price)}</strong>
            </div>
          </div>
        </section>

        {/* ---------------- LOAN ---------------- */}
        <section data-shot={SHOT.loan} className="flex flex-col gap-[42vh] px-[7vw] pt-[20vh] pb-[16vh]">
          <p className={`font-mincho text-[clamp(24px,3vw,44px)] leading-[1.7] font-semibold ${onSky}`} data-sunset>
            <span className="block font-grotesk text-[13px] font-semibold tracking-[0.3em] text-[#d9a05b]">SUNSET</span>
            富士山の稜線に、
            <br />
            陽が沈む。
          </p>
          <div className={`grid max-w-[1080px] gap-10 p-[clamp(20px,4vw,48px)] lg:grid-cols-2 ${panel}`} data-loan>
            <div>
              <p className={eyebrow}>LOAN SIMULATOR</p>
              <h2 className={h2}>毎月の返済を、試算する</h2>
              <p className="mt-4 text-[14px] leading-[1.9] opacity-70">
                物件価格は、上で選んだ {p.id}・{floor}階の {yen(price)} です。
              </p>
              <div className="mt-8 flex flex-col gap-6">
                {[
                  { label: "頭金", value: down, set: setDown, min: 0, max: Math.min(5000, price), step: 100, fmt: (v: number) => `${v.toLocaleString()}万円` },
                  { label: "金利（変動）", value: rate, set: setRate, min: 0.3, max: 2.5, step: 0.05, fmt: (v: number) => `${v.toFixed(2)}%` },
                  { label: "返済期間", value: years, set: setYears, min: 10, max: 50, step: 1, fmt: (v: number) => `${v}年` },
                ].map((f) => (
                  <label key={f.label} className="flex flex-col gap-2">
                    <span className="flex justify-between text-[13px] font-bold">
                      {f.label}
                      <span className="font-grotesk text-[16px]">{f.fmt(f.value)}</span>
                    </span>
                    <input type="range" min={f.min} max={f.max} step={f.step} value={Math.min(f.value, f.max)} onChange={(e) => f.set(Number(e.target.value))} className="accent-[#d9a05b]" />
                  </label>
                ))}
              </div>
            </div>
            <div className="flex flex-col justify-center gap-6 rounded-[4px] bg-[#1f3a5f] p-8 text-white">
              <p className="text-[13px] opacity-70">毎月の返済額（元利均等）</p>
              <AnimatePresence mode="popLayout">
                <motion.p
                  key={Math.round(monthly / 100)}
                  className="font-grotesk text-[clamp(44px,5vw,68px)] leading-none font-bold"
                  initial={{ y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -16, opacity: 0 }}
                >
                  ¥{Math.round(monthly).toLocaleString()}
                </motion.p>
              </AnimatePresence>
              <dl className="grid grid-cols-2 gap-4 border-t border-white/15 pt-6 text-[13px]">
                <div>
                  <dt className="opacity-60">借入額</dt>
                  <dd className="mt-1 font-grotesk text-[18px]">{yen(Math.max(0, price - down))}</dd>
                </div>
                <div>
                  <dt className="opacity-60">総返済額</dt>
                  <dd className="mt-1 font-grotesk text-[18px]">{yen(Math.round((monthly * n) / 10000))}</dd>
                </div>
              </dl>
              <p className="text-[11px] leading-[1.8] opacity-55">※ 金利は返済期間中変わらないものとした概算です。諸費用は含みません。</p>
            </div>
          </div>
        </section>

        {/* ---------------- OUTLINE ---------------- */}
        <section data-shot={SHOT.outline} className="px-[7vw] py-[16vh]">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr]">
            <div className={onSky}>
              <p className={eyebrow}>OUTLINE</p>
              <h2 className={h2}>物件概要</h2>
              <div className="mt-10 grid grid-cols-2 gap-6" data-stats>
                {[
                  { to: 4, unit: "分", k: "駅まで徒歩" },
                  { to: 45, unit: "階", k: "地上" },
                  { to: 2.7, dec: 1, unit: "m", k: "リビング天井高" },
                  { to: 412, unit: "戸", k: "総戸数" },
                ].map((s) => (
                  <div key={s.k} className="border-t border-current/25 pt-4" data-stat>
                    <p className="font-grotesk text-[44px] leading-none font-bold">
                      <span data-to={s.to} data-dec={s.dec ?? 0}>
                        0
                      </span>
                      <small className="ml-1 text-[16px]">{s.unit}</small>
                    </p>
                    <p className="mt-2 text-[13px] opacity-70">{s.k}</p>
                  </div>
                ))}
              </div>
            </div>
            <dl className={`self-end ${panel}`} data-specs>
              {SPECS.map((s) => (
                <div key={s.k} className="grid grid-cols-[110px_1fr] gap-4 border-b border-[#1f3a5f]/10 px-7 py-5 last:border-0" data-spec>
                  <dt className="text-[13px] opacity-60">{s.k}</dt>
                  <dd className="text-[15px]">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ---------------- FAQ ---------------- */}
        <section data-shot={SHOT.faq} className={`max-w-[860px] px-[7vw] py-[16vh] ${onSky}`} data-faqs>
          <p className={eyebrow}>FAQ</p>
          <h2 className={`${h2} mb-10`}>よくあるご質問</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-current/20 last:border-b"
            buttonClass="py-6 font-mincho text-[18px] font-semibold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="text-[28px] text-[#d9a05b]"
          />
        </section>

        {/* ---------------- VISIT ---------------- */}
        <section id="visit" data-shot={SHOT.visit} className="flex min-h-[130svh] items-center px-[7vw] pt-[10vh] pb-[16vh]">
          <div className="w-full max-w-[620px] rounded-[6px] border border-white/12 bg-[#0b1426]/55 p-[clamp(24px,4vw,48px)] text-center text-white shadow-[0_30px_90px_rgba(0,0,0,0.35)] backdrop-blur-[16px]" data-visit>
            <p className={eyebrow}>MODEL ROOM</p>
            <h2 className="mt-4 font-mincho text-[clamp(26px,3.2vw,44px)] leading-[1.5] font-extrabold">
              今夜の景色を、
              <br />
              確かめに来てください。
            </h2>
            <p className="mt-4 text-[14px] leading-[1.9] text-white/65">モデルルームでは、45階からの眺望を VR でご体験いただけます。</p>
            <p className="mt-8 text-[13px] font-bold">日付</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {DATES.map((d) => (
                <button
                  key={d}
                  onClick={() => (setDate(d), setBooked(false))}
                  className={`rounded-full border px-4 py-2 text-[14px] transition-colors ${date === d ? "border-white bg-white text-[#0b1426]" : "border-white/20 hover:border-white/50"}`}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="mt-6 text-[13px] font-bold">時間</p>
            <div className="mt-3 flex justify-center gap-2">
              {TIMES.map((t) => (
                <button
                  key={t}
                  onClick={() => (setTime(t), setBooked(false))}
                  className={`rounded-full border px-5 py-2 font-grotesk text-[15px] transition-colors ${time === t ? "border-[#d9a05b] bg-[#d9a05b] text-white" : "border-white/20 hover:border-white/50"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <Magnetic className="mt-10">
              <button onClick={() => setBooked(true)} className="rounded-full bg-[#d9a05b] px-[40px] py-[18px] font-bold text-[#0b1426] shadow-[0_0_40px_rgba(217,160,91,0.45)]">
                この日時で予約する
              </button>
            </Magnetic>
            <AnimatePresence>
              {booked && (
                <motion.p className="mt-6 text-[15px] font-bold text-[#f2c68c]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {date} {time} で仮予約しました。確認メールをお送りします（デモ）。
                </motion.p>
              )}
            </AnimatePresence>
            <p className="mt-10 text-[12px] text-white/45">※ 架空の分譲マンションです</p>
          </div>
        </section>
      </main>
    </SmoothScroll>
  );
}
