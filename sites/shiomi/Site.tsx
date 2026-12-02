"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { CLASSIFIEDS, ERAS } from "./eras";
import { FrontPage, PAGE_W } from "./FrontPage";

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

const DATES: Record<number, string> = {
  1926: "大正十五年五月三日",
  1964: "昭和三十九年十月十日",
  1989: "平成元年四月十五日",
  2000: "平成十二年一月一日",
};
const today = () => {
  const d = new Date();
  return `令和${d.getFullYear() - 2018}年${d.getMonth() + 1}月${d.getDate()}日（${"日月火水木金土"[d.getDay()]}曜日）`;
};
const V = "[writing-mode:vertical-rl]";
const CATS = ["求人", "売ります", "求む", "おしらせ"];

/** 幅 1180px の紙面を、置き場所の幅に合わせて縮める。full のときは原寸で横にスクロールさせる */
function Fit({ children, full = false }: { children: ReactNode; full?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(1);
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      setS(full ? 1 : Math.min(1, box.current!.clientWidth / PAGE_W));
      setH(inner.current!.offsetHeight);
    });
    ro.observe(box.current!);
    ro.observe(inner.current!);
    return () => ro.disconnect();
  }, [full]);
  return (
    <div ref={box} className={full ? "overflow-x-auto" : "overflow-hidden"} data-lenis-prevent={full || undefined} style={{ height: h * s || undefined }}>
      <div ref={inner} className="origin-top-left shadow-[0_30px_60px_rgba(0,0,0,0.25)]" style={{ width: PAGE_W, transform: `scale(${s})` }}>
        {children}
      </div>
    </div>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [H, setH] = useState(960);
  const [fit, setFit] = useState(0.6);
  const [eraI, setEraI] = useState(ERAS.length - 1);
  const [date, setDate] = useState("令和八年");
  const [full, setFull] = useState(false);
  const [gogai, setGogai] = useState("潮見港に大型客船");
  const [cat, setCat] = useState(CATS[0]);
  const [lines, setLines] = useState(["", "", ""]);
  const [ads, setAds] = useState(CLASSIFIEDS.map((c, i) => ({ ...c, id: i, mine: false })));
  const era = ERAS[eraI];
  const now = ERAS[ERAS.length - 1];

  useEffect(() => {
    setDate(today());
    const m = () => {
      const h = measure.current?.offsetHeight ?? 960;
      setH(h);
      setFit(Math.min((window.innerWidth * 0.92) / PAGE_W, (window.innerHeight * 0.82) / h));
    };
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);

  useGSAP(
    () => {
      // 新聞を広げる：下半分が後ろから降りてきて、紙面が平らになる
      gsap.set("[data-flap]", { rotationX: -179.5, z: -2, transformOrigin: "50% 0%" });
      gsap
        .timeline({
          scrollTrigger: { trigger: "[data-unfold]", start: "top top", end: "+=160%", pin: true, scrub: 0.7 },
        })
        .fromTo("[data-sheet]", { rotationX: 32, y: () => (H * fit) / 4, scale: 0.9 }, { rotationX: 0, y: 0, scale: 1, duration: 1, ease: "power2.inOut" }, 0)
        .to("[data-flap]", { rotationX: 0, z: 0, duration: 0.8, ease: "power2.inOut" }, 0.15)
        .to("[data-shade]", { opacity: 0, duration: 0.5 }, 0.45)
        .to("[data-unfold-copy]", { autoAlpha: 0, y: -20, duration: 0.2 }, 0);
      gsap.from("[data-unfold-copy] > *", { y: 20, opacity: 0, stagger: 0.12, duration: 1, ease: "expo.out", delay: 0.3 });
      gsap.utils.toArray<HTMLElement>("[data-rise]").forEach((el) =>
        gsap.from(el, { y: 50, opacity: 0, duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 85%" } }),
      );
    },
    { scope: root, dependencies: [H, fit], revertOnUpdate: true },
  );

  // 年を替えたら、見出しを活字が組み直されるように
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = root.current?.querySelector("[data-archive] [data-head]");
    if (el) gsap.fromTo(el, { scrambleText: { text: " " } }, { duration: 1.1, scrambleText: { text: era.head, chars: "潮見新報港町海風橋空朝日年月島山川浜", speed: 0.7 } });
    gsap.fromTo("[data-archive] article > div > *", { opacity: 0.25 }, { opacity: 1, duration: 0.6, stagger: 0.08, ease: "power1.out" });
  }, [era]);

  const throwCopies = (from: HTMLElement) => {
    const r = from.getBoundingClientRect();
    const layer = root.current!.querySelector<HTMLElement>("[data-throw]")!;
    for (let i = 0; i < 18; i++) {
      const el = document.createElement("div");
      el.className = "fixed z-[120] flex h-[120px] w-[86px] flex-col items-center border-2 border-[#c8102e] bg-[#f6f1e4] p-1 text-[#161616] shadow-[0_6px_14px_rgba(0,0,0,0.25)]";
      el.innerHTML = `<span style="background:#c8102e;color:#fff;font-weight:900;font-size:11px;padding:0 4px">号外</span><span style="writing-mode:vertical-rl;font-weight:900;font-size:12px;line-height:1.1;margin-top:4px;overflow:hidden;max-height:92px">${gogai.replace(/[<>&]/g, "")}</span>`;
      el.style.left = `${r.left + r.width / 2 - 43}px`;
      el.style.top = `${r.top - 60}px`;
      layer.appendChild(el);
      const dx = (Math.random() - 0.5) * window.innerWidth * 0.9;
      gsap
        .timeline({ onComplete: () => el.remove() })
        .to(el, { x: dx * 0.5, y: -window.innerHeight * (0.3 + Math.random() * 0.4), rotation: (Math.random() - 0.5) * 360, duration: 0.7, ease: "power2.out" })
        .to(el, { x: dx, y: window.innerHeight * 1.2, rotation: `+=${(Math.random() - 0.5) * 540}`, duration: 1.6 + Math.random(), ease: "power1.in" });
    }
  };

  const submit = () => {
    if (!lines.some((l) => l.trim())) return;
    setAds((a) => [{ cat, lines: lines.map((l) => l || "　"), id: Date.now(), mine: true }, ...a]);
    setLines(["", "", ""]);
  };
  const filled = lines.filter((l) => l.trim()).length;

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <SiteChrome slug="shiomi" />
        <div ref={root} className="bg-[#2b2622] font-mincho text-[#161616]">
          <div data-throw />
          {/* 紙面の高さを測るための、見えない1面 */}
          <div ref={measure} className="pointer-events-none invisible fixed top-0 left-0 -z-10" aria-hidden>
            <FrontPage era={now} date={date} />
          </div>

          {/* 広げる */}
          <section data-unfold className="relative flex h-svh items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_30%_20%,#5a4b3c,#2b2622_70%)]">
            <div data-unfold-copy className="absolute top-[86px] left-1/2 z-10 -translate-x-1/2 text-center text-[#efe6d4]">
              <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] opacity-70">SHIOMI SHIMPO — SINCE 1926</p>
              <p className="mt-2 font-oldmincho text-[clamp(20px,2.4vw,30px)] font-bold">けさの朝刊が、届いています。</p>
              <p className="mt-2 text-[12px] opacity-70">↓ スクロールで広げる</p>
            </div>
            <div className="relative [perspective:2400px]" style={{ width: PAGE_W * fit, height: H * fit }}>
              <div data-sheet className="absolute top-0 left-0 origin-top-left transform-3d" style={{ width: PAGE_W, height: H, scale: String(fit) }}>
                <div className="absolute inset-0 [clip-path:inset(0_0_50%_0)]">
                  <FrontPage era={now} date={date} />
                </div>
                <div data-flap className="absolute left-0 w-full transform-3d" style={{ top: H / 2, height: H / 2 }}>
                  <div className="absolute inset-0 overflow-hidden backface-hidden">
                    <div style={{ marginTop: -H / 2 }}>
                      <FrontPage era={now} date={date} />
                    </div>
                    <div data-shade className="absolute inset-0 bg-linear-to-b from-black/35 to-transparent" />
                  </div>
                  {/* 裏面（最終面）。うっすら文字が透けている */}
                  <div className="absolute inset-0 flex rotate-x-180 items-center justify-center backface-hidden" style={{ background: now.paper }}>
                    <p className={`font-oldmincho text-[90px] font-black opacity-15 ${V}`}>テレビ・ラジオ</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 縮刷版 */}
          <section data-archive className="bg-[#e9e2d2] px-[4vw] py-[12vh]" style={{ backgroundColor: era.paper }}>
            <div data-rise className="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] opacity-60">ARCHIVE 1926—2026</p>
                <h2 className="mt-2 font-oldmincho text-[clamp(30px,4vw,52px)] leading-tight font-black">百年分の、1面。</h2>
                <p className="mt-3 max-w-[460px] text-[14px] leading-[1.9]">年を選ぶと、その日の1面に組み直されます。戦前の見出しは、右から左へ読みます。</p>
              </div>
              <button onClick={() => setFull((v) => !v)} className="border-2 border-current px-4 py-2 font-jp text-[13px] font-bold md:hidden">
                {full ? "画面に合わせる" : "原寸で読む"}
              </button>
            </div>
            <div data-rise className="relative mx-auto mt-10 max-w-[1180px]">
              <div className="absolute inset-x-0 top-[13px] h-[2px] bg-current opacity-30" />
              <div className="relative flex justify-between" role="radiogroup" aria-label="年">
                {ERAS.map((e, i) => (
                  <button key={e.year} role="radio" aria-checked={i === eraI} onClick={() => setEraI(i)} className="group flex flex-col items-center gap-2">
                    <span className={`size-7 rounded-full border-2 border-current transition-colors ${i === eraI ? "bg-current" : "bg-transparent group-hover:bg-current/20"}`} style={{ backgroundColor: i === eraI ? era.ink : undefined }} />
                    <span className="font-grotesk text-[15px] font-bold tabular-nums">{e.year}</span>
                    <span className="text-[11px] opacity-70 max-sm:hidden">{e.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mx-auto mt-10 max-w-[1180px]">
              <Fit full={full}>
                <FrontPage era={era} date={era.year === 2026 ? date : DATES[era.year]} />
              </Fit>
            </div>
          </section>

          {/* 号外 */}
          <section className="bg-[#c8102e] px-[5vw] py-[14vh] text-white">
            <div className="mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-[1fr_380px]">
              <div data-rise>
                <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] opacity-80">EXTRA</p>
                <h2 className="mt-2 font-oldmincho text-[clamp(34px,4.6vw,64px)] leading-tight font-black">号外を、刷って配る。</h2>
                <p className="mt-4 max-w-[480px] text-[15px] leading-[1.9]">大きな出来事があると、新聞社は駅前で号外を配ります。見出しを書いて、配ってみてください。</p>
                <label htmlFor="sh-gogai" className="mt-8 block font-jp text-[13px] font-bold">
                  見出し（12文字まで）
                </label>
                <input id="sh-gogai" value={gogai} maxLength={12} onChange={(e) => setGogai(e.target.value)} className="mt-2 w-full border-b-2 border-white bg-transparent py-2 font-oldmincho text-[clamp(24px,2.6vw,34px)] font-black outline-none placeholder:text-white/50" placeholder="見出しを入れる" />
                <div className="mt-8">
                  <Magnetic>
                    <button onClick={(e) => throwCopies(e.currentTarget)} className="bg-white px-8 py-4 font-jp text-[15px] font-black text-[#c8102e] shadow-[6px_6px_0_rgba(0,0,0,0.3)] active:translate-y-0.5">
                      号外を配る
                    </button>
                  </Magnetic>
                </div>
              </div>
              <div data-rise className="relative mx-auto aspect-[1/1.35] w-full max-w-[380px] rotate-2 bg-[#f6f1e4] p-5 text-[#161616] shadow-[0_30px_60px_rgba(0,0,0,0.35)]">
                <div className="flex h-full flex-row-reverse gap-4 border-[3px] border-[#c8102e] p-4">
                  <div className={`flex flex-col items-center justify-between ${V}`}>
                    <span className="bg-[#c8102e] px-1 py-3 font-jp text-[34px] leading-none font-black text-white">号外</span>
                  </div>
                  <p className={`flex-1 overflow-hidden font-oldmincho text-[clamp(40px,5vw,64px)] leading-[1.1] font-black ${V}`}>{gogai || "　"}</p>
                  <div className={`text-[12px] leading-[1.6] ${V}`}>
                    <p>潮見新報社</p>
                    <p>{date}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 三行広告 */}
          <section className="bg-[#f5f2ea] px-[5vw] py-[14vh]">
            <div className="mx-auto max-w-[1180px]">
              <div data-rise className="grid gap-10 lg:grid-cols-[380px_1fr]">
                <div>
                  <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] opacity-60">CLASSIFIED</p>
                  <h2 className="mt-2 font-oldmincho text-[clamp(30px,4vw,52px)] leading-tight font-black">三行で、伝える。</h2>
                  <p className="mt-3 text-[14px] leading-[1.9]">1行14文字まで、3行。いちばん短い広告です。</p>
                  <div className="mt-6 flex flex-wrap gap-2" role="radiogroup" aria-label="分類">
                    {CATS.map((c) => (
                      <button key={c} role="radio" aria-checked={cat === c} onClick={() => setCat(c)} className={`border-2 border-[#161616] px-3 py-1 font-jp text-[13px] font-bold ${cat === c ? "bg-[#161616] text-white" : ""}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 space-y-2">
                    {lines.map((l, i) => (
                      <input
                        key={i}
                        value={l}
                        maxLength={14}
                        aria-label={`${i + 1}行目`}
                        placeholder={["何を", "いつ・いくら", "連絡先"][i]}
                        onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? e.target.value : x)))}
                        className="w-full border-b border-[#161616] bg-transparent py-1.5 text-[16px] outline-none placeholder:text-[#161616]/35"
                      />
                    ))}
                  </div>
                  <div className="mt-6 flex items-center justify-between">
                    <p className="font-jp text-[14px] font-bold">
                      掲載料 <span className="text-[24px]">¥{(filled * 800).toLocaleString()}</span>
                    </p>
                    <button onClick={submit} disabled={!filled} className="bg-[#161616] px-5 py-2.5 font-jp text-[14px] font-bold text-white disabled:opacity-30">
                      入稿する
                    </button>
                  </div>
                </div>
                <ul className="grid content-start gap-0 self-start border-t-2 border-l-2 border-[#161616] sm:grid-cols-2 xl:grid-cols-3">
                  <AnimatePresence initial={false}>
                    {ads.map((a) => (
                      <motion.li
                        key={a.id}
                        layout
                        initial={{ opacity: 0, backgroundColor: "#ffe98a" }}
                        animate={{ opacity: 1, backgroundColor: a.mine ? "#fff6c9" : "#f5f2ea" }}
                        transition={{ duration: 0.6 }}
                        className="border-r-2 border-b-2 border-[#161616] p-4"
                      >
                        <p className="inline-block bg-[#161616] px-1.5 font-jp text-[11px] font-bold text-white">{a.cat}</p>
                        {a.lines.map((l, j) => (
                          <p key={j} className={`text-[14px] leading-[1.65] ${j === 0 ? "font-bold" : ""}`}>
                            {l}
                          </p>
                        ))}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            </div>
          </section>

          <footer className="bg-[#161616] px-[5vw] pt-[10vh] pb-[110px] text-[#efe6d4]">
            <div className="mx-auto flex max-w-[1180px] flex-wrap items-end justify-between gap-8">
              <p className={`font-oldmincho text-[64px] leading-none font-black ${V}`}>潮見新報</p>
              <div className="text-[14px] leading-[1.9]">
                <p>朝刊 月ぎめ 3,400円 ・ 毎朝5時までにお届け</p>
                <p className="mt-4">
                  <a href="#" onClick={(e) => e.preventDefault()} className="inline-block border-2 border-[#efe6d4] px-6 py-3 font-jp font-bold hover:bg-[#efe6d4] hover:text-[#161616]">
                    購読を申し込む
                  </a>
                </p>
                <p className="mt-6 text-[11px] opacity-50">※ 架空の新聞です。記事・広告はすべて架空です</p>
              </div>
            </div>
          </footer>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
