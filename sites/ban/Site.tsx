"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { charsIn, fadeUp } from "@/lib/anim";
import Cover from "./Cover";
import { GENRES, GRADE_NOTE, RECORDS, tracks, type Genre, type Rec } from "./records";
import { Listener } from "./sound";

gsap.registerPlugin(Flip);

const Vinyl = dynamic(() => import("./Vinyl"), { ssr: false });

type Mode = "crate" | "shelf" | "list";
type Sort = "new" | "cheap" | "dear" | "year";

const MODES: { key: Mode; name: string; icon: React.ReactNode }[] = [
  {
    key: "crate",
    name: "箱で掘る",
    icon: (
      <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
        <path d="M3 8h14v9H3z M5 8l2-5h8l-1 5" className="fill-none stroke-current" strokeWidth={1.6} />
      </svg>
    ),
  },
  {
    key: "shelf",
    name: "棚に並べる",
    icon: (
      <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
        <path d="M3 3h6v6H3z M11 3h6v6h-6z M3 11h6v6H3z M11 11h6v6h-6z" className="fill-current" />
      </svg>
    ),
  },
  {
    key: "list",
    name: "一覧",
    icon: (
      <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
        <path d="M3 4h14 M3 10h14 M3 16h14" className="stroke-current" strokeWidth={2} />
      </svg>
    ),
  },
];
const SORTS: { key: Sort; name: string; fn: (a: Rec, b: Rec) => number }[] = [
  { key: "new", name: "入荷順", fn: (a, b) => a.id.localeCompare(b.id) },
  { key: "cheap", name: "安い順", fn: (a, b) => a.price - b.price },
  { key: "dear", name: "高い順", fn: (a, b) => b.price - a.price },
  { key: "year", name: "年代順", fn: (a, b) => a.year - b.year },
];

const yen = (n: number) => `¥${n.toLocaleString()}`;

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("shelf");
  const [genre, setGenre] = useState<Genre | "ALL">("ALL");
  const [sort, setSort] = useState<Sort>("new");
  const [open, setOpen] = useState<string | null>(null);
  const [hold, setHold] = useState<string[]>([]);
  const [playing, setPlaying] = useState(false);
  const [rpm, setRpm] = useState(33.3);

  // 並びを変える直前の位置を覚えておき、描き変わった直後に Flip で動かす
  const layoutState = useRef<Flip.FlipState | null>(null);
  const coverState = useRef<Flip.FlipState | null>(null);
  const change = (fn: () => void) => {
    layoutState.current = Flip.getState("[data-record], [data-cover]", { props: "borderRadius" });
    fn();
  };

  const sorted = useMemo(() => [...RECORDS].sort(SORTS.find((s) => s.key === sort)!.fn), [sort]);
  const shown = (r: Rec) => genre === "ALL" || r.genre === genre;
  const count = RECORDS.filter(shown).length;
  const rec = RECORDS.find((r) => r.id === open);

  useGSAP(
    () => {
      charsIn("[data-title]", { stagger: 0.06, duration: 1.3, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.7 });
      gsap.from("[data-record]", {
        opacity: 0,
        y: 40,
        stagger: 0.025,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: "[data-bin]", start: "top 85%" },
      });
      fadeUp("[data-info] > *", root.current!.querySelector("[data-info]")!, { stagger: 0.1 });
    },
    { scope: root },
  );

  // 並び・絞り込み・表示の切り替え
  useGSAP(
    () => {
      const state = layoutState.current;
      if (!state) return;
      layoutState.current = null;
      Flip.from(state, {
        duration: 0.85,
        ease: "power3.inOut",
        stagger: 0.012,
        absolute: true,
        nested: true,
        prune: true,
        onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.6, delay: 0.25, ease: "back.out(1.6)" }),
        onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.4, duration: 0.45, ease: "power2.in" }),
        // 並びが変わるとページの高さが変わるので、ScrollTrigger の位置を測りなおす
        onComplete: () => ScrollTrigger.refresh(),
      });
      gsap.fromTo("[data-meta]", { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.6 });
    },
    { dependencies: [mode, genre, sort], scope: root },
  );

  // ジャケットが詳細画面へ飛んでいく / 戻ってくる
  useGSAP(
    () => {
      const state = coverState.current;
      if (!state) return;
      coverState.current = null;
      const id = state.elementStates[0]?.id;
      if (!id) return;
      // 開くときは詳細のジャケットへ、閉じるときは一覧のジャケットへ（詳細は消えていく途中なので除く）
      Flip.from(state, {
        targets: open ? "[data-detail-cover]" : `[data-flip-id='${id}']:not([data-detail-cover])`,
        duration: 0.75,
        ease: "power3.inOut",
        zIndex: 80,
        absolute: true,
        scale: true,
      });
      if (open) {
        gsap.fromTo("[data-vinyl]", { xPercent: -45, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 1, ease: "power3.out", delay: 0.55 });
        gsap.from("[data-detail] > *", { opacity: 0, y: 20, stagger: 0.05, delay: 0.35 });
      }
    },
    { dependencies: [open], scope: root },
  );

  const openRec = (id: string) => {
    coverState.current = Flip.getState(`[data-flip-id='cover-${id}']`);
    setPlaying(false);
    setOpen(id);
  };
  const close = () => {
    if (!open) return;
    coverState.current = Flip.getState(`[data-detail-cover]`);
    setOpen(null);
  };

  // 試聴の音。針を落としているあいだだけ鳴らし、盤の回転に合わせて速さを変える
  const listener = useRef<Listener | null>(null);
  useEffect(() => () => listener.current?.close(), []);
  useEffect(() => {
    if (!playing || !rec) {
      listener.current?.stop();
      return;
    }
    listener.current ??= new Listener();
    const l = listener.current;
    l.start(rec);
    let raf = 0;
    const tick = () => {
      l.update();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, rec]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        {/* GSAP のセレクタが詳細画面にも届くよう、ページ全体を scope にする */}
        <div ref={root}>
          <SiteChrome slug="ban" tone="light" />
          <main className="relative min-h-svh bg-[#efe9df] font-jp text-[#1b1714]">
            {/* 見出し */}
            <section className="relative flex min-h-[86svh] flex-col justify-end overflow-hidden px-[5vw] pt-[120px] pb-[8vh]">
              <p className="absolute top-[90px] right-[5vw] text-right font-grotesk text-[11px] leading-[1.9] font-bold tracking-[0.2em] opacity-70">
                USED RECORDS
                <br />
                JAZZ / SOUL / CITY POP
                <br />
                AMBIENT / ROCK
              </p>
              <h1 className="font-mincho text-[clamp(120px,26vw,400px)] leading-[0.85] font-extrabold tracking-[-0.04em]" data-title data-intro>
                盤
              </h1>
              <div className="mt-8 flex flex-wrap items-end justify-between gap-8" data-hero-sub>
                <p className="font-syne text-[clamp(28px,4vw,56px)] leading-none font-extrabold">BAN RECORDS</p>
                <p className="max-w-[420px] text-[14px] leading-[2] opacity-75">
                  丸山町の中古レコード店。ジャズ、ソウル、シティポップを中心に、毎週300枚を入れ替えています。下の箱から、気になる一枚を掘ってみてください。
                </p>
              </div>
            </section>

            {/* 操作バー */}
            <div className="sticky top-0 z-20 border-y border-[#1b1714]/15 bg-[#efe9df]/90 px-[5vw] py-3 backdrop-blur-[10px]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-14 sm:pt-0 sm:pl-[170px]">
                <div className="flex rounded-full bg-[#1b1714]/6 p-1" role="group" aria-label="表示">
                  {MODES.map((m) => (
                    <button
                      key={m.key}
                      onClick={() => m.key !== mode && change(() => setMode(m.key))}
                      className="relative flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-bold"
                      aria-pressed={mode === m.key}
                    >
                      {mode === m.key && (
                        <motion.span
                          layoutId="ban-mode"
                          className="absolute inset-0 rounded-full bg-[#1b1714]"
                          transition={{ type: "spring", stiffness: 400, damping: 34 }}
                        />
                      )}
                      <span className={`relative flex items-center gap-1.5 ${mode === m.key ? "text-[#efe9df]" : ""}`}>
                        {m.icon}
                        {m.name}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(["ALL", ...GENRES] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => g !== genre && change(() => setGenre(g))}
                      className={`rounded-full border px-3 py-1.5 font-grotesk text-[11px] font-bold tracking-[0.08em] transition-colors ${
                        genre === g ? "border-[#c8452c] bg-[#c8452c] text-white" : "border-[#1b1714]/20 hover:border-[#1b1714]"
                      }`}
                      aria-pressed={genre === g}
                    >
                      {g === "ALL" ? "すべて" : g}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-[12px] font-bold">
                  並び
                  <select
                    value={sort}
                    onChange={(e) => change(() => setSort(e.target.value as Sort))}
                    className="rounded-full border border-[#1b1714]/20 bg-transparent px-3 py-1.5"
                  >
                    {SORTS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="ml-auto font-grotesk text-[12px] font-bold tabular-nums">
                  {count}枚
                  <AnimatePresence>
                    {hold.length > 0 && (
                      <motion.span
                        key="hold"
                        className="ml-3 rounded-full bg-[#c8452c] px-2.5 py-1 text-white"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                      >
                        取り置き {hold.length}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </p>
              </div>
            </div>

            {/* レコード。3つの表示を、同じ要素の並べ替えで切り替える */}
            <section className="px-[5vw] py-[8vh]" data-bin>
              {mode === "crate" && <p className="mb-6 text-center text-[13px] opacity-60">マウスを乗せると、箱の中の一枚が起き上がります</p>}
              <div
                className={
                  mode === "crate"
                    ? "relative mx-auto flex max-w-[480px] flex-col items-stretch pt-[300px] pb-[60px] [perspective:1400px]"
                    : mode === "shelf"
                      ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,170px),1fr))] gap-x-5 gap-y-8"
                      : "mx-auto flex max-w-[1000px] flex-col"
                }
              >
                {sorted.map((r) => {
                  const hidden = !shown(r);
                  const isOpen = open === r.id;
                  return (
                    <button
                      key={r.id}
                      data-record
                      data-flip-id={`rec-${r.id}`}
                      onClick={() => openRec(r.id)}
                      className={`group relative text-left ${hidden ? "hidden" : ""} ${
                        mode === "crate"
                          ? "-mb-px h-[46px] transition-[height] duration-500 ease-out last:h-[380px] hover:z-10 hover:h-[300px]"
                          : mode === "shelf"
                            ? "flex flex-col"
                            : "grid grid-cols-[56px_1fr_auto] items-center gap-4 border-b border-[#1b1714]/12 py-3 sm:grid-cols-[56px_1.4fr_1fr_90px_70px_90px]"
                      }`}
                      aria-label={`${r.title} / ${r.artist}`}
                    >
                      <span
                        data-cover
                        data-flip-id={`cover-${r.id}`}
                        data-hidden={isOpen ? "" : undefined}
                        className={`block overflow-hidden bg-[#ddd] ${isOpen ? "invisible" : ""} ${
                          mode === "crate"
                            ? "absolute inset-x-0 bottom-0 aspect-square origin-bottom rounded-[4px] shadow-[0_-8px_24px_rgba(0,0,0,0.25)] transition-transform duration-500 ease-out [transform:rotateX(58deg)] group-last:[transform:rotateX(8deg)] group-hover:[transform:rotateX(6deg)]"
                            : mode === "shelf"
                              ? "aspect-square w-full rounded-[4px] shadow-[0_14px_30px_rgba(40,25,10,0.18)] transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:-rotate-1"
                              : "size-14 rounded-[3px]"
                        }`}
                      >
                        <Cover r={r} />
                      </span>
                      {mode === "shelf" && (
                        <span className="mt-3 block" data-meta>
                          <span className="block truncate text-[14px] font-bold">{r.title}</span>
                          <span className="block truncate text-[12px] opacity-60">{r.artist}</span>
                          <span className="mt-1 flex items-center justify-between font-grotesk text-[12px]">
                            <span className="font-bold">{yen(r.price)}</span>
                            <span className="opacity-50">{r.year}</span>
                          </span>
                        </span>
                      )}
                      {mode === "list" && (
                        <>
                          <span className="min-w-0" data-meta>
                            <span className="block truncate text-[15px] font-bold">{r.title}</span>
                            <span className="block truncate text-[12px] opacity-60 sm:hidden">{r.artist}</span>
                          </span>
                          <span className="truncate text-[13px] opacity-70 max-sm:hidden" data-meta>
                            {r.artist}
                          </span>
                          <span className="font-grotesk text-[11px] font-bold tracking-[0.08em] opacity-60 max-sm:hidden" data-meta>
                            {r.genre}
                          </span>
                          <span className="font-grotesk text-[12px] opacity-60 max-sm:hidden" data-meta>
                            {r.year} · {r.grade}
                          </span>
                          <span className="text-right font-grotesk text-[14px] font-bold" data-meta>
                            {yen(r.price)}
                          </span>
                        </>
                      )}
                      {mode === "crate" && (
                        <span
                          className="pointer-events-none absolute top-1 right-2 z-1 font-grotesk text-[10px] font-bold tracking-[0.1em] text-white opacity-0 mix-blend-difference transition-opacity group-hover:opacity-100"
                          data-meta
                        >
                          {r.en} · {yen(r.price)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 店の情報 */}
            <section className="border-t border-[#1b1714]/15 px-[5vw] py-[14vh]">
              <div className="grid gap-12 md:grid-cols-3" data-info>
                <div>
                  <p className="font-grotesk text-[11px] font-bold tracking-[0.25em] text-[#c8452c]">BUY</p>
                  <h2 className="mt-3 font-mincho text-[30px] font-extrabold">買い取ります</h2>
                  <p className="mt-3 text-[14px] leading-[1.9] opacity-75">
                    1枚から、出張でも。ジャケットの状態より、盤の状態を大切に見ています。査定の理由は、1枚ずつ説明します。
                  </p>
                </div>
                <div>
                  <p className="font-grotesk text-[11px] font-bold tracking-[0.25em] text-[#c8452c]">GRADE</p>
                  <h2 className="mt-3 font-mincho text-[30px] font-extrabold">盤の状態</h2>
                  <dl className="mt-3 flex flex-col gap-2 text-[13px]">
                    {Object.entries(GRADE_NOTE).map(([k, v]) => (
                      <div key={k} className="flex gap-3">
                        <dt className="w-10 shrink-0 font-grotesk font-bold">{k}</dt>
                        <dd className="opacity-75">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div>
                  <p className="font-grotesk text-[11px] font-bold tracking-[0.25em] text-[#c8452c]">SHOP</p>
                  <h2 className="mt-3 font-mincho text-[30px] font-extrabold">丸山町2丁目</h2>
                  <p className="mt-3 text-[14px] leading-[1.9] opacity-75">
                    13:00〜21:00 · 水曜定休
                    <br />
                    試聴は3枚まで、店のプレーヤーでどうぞ。
                  </p>
                  <p className="mt-6 text-[12px] opacity-50">※ 架空のレコード店です</p>
                </div>
              </div>
            </section>
          </main>

          {/* 詳細 */}
          <AnimatePresence>
            {rec && (
              <motion.div
                key="detail"
                className="fixed inset-0 z-60 overflow-y-auto bg-[#1b1714]/88 font-jp text-[#efe9df] backdrop-blur-[10px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { delay: 0.2 } }}
                onClick={(e) => e.target === e.currentTarget && close()}
                data-lenis-prevent
              >
                <div
                  className="mx-auto grid min-h-full max-w-[1200px] items-center gap-10 px-[5vw] py-[100px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
                  onClick={(e) => e.target === e.currentTarget && close()}
                >
                  <div className="relative aspect-[1.75/1] w-full">
                    {/* 盤はジャケットの後ろから、右へ引き出される */}
                    <div className="absolute top-[-8%] left-[30%] aspect-square h-[116%]" data-vinyl>
                      <Vinyl rec={rec} playing={playing} rpm={rpm} />
                    </div>
                    <div
                      data-detail-cover
                      data-flip-id={`cover-${rec.id}`}
                      className="absolute top-[6%] left-0 aspect-square h-[88%] overflow-hidden rounded-[4px] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
                    >
                      <Cover r={rec} />
                    </div>
                  </div>
                  <div data-detail>
                    <p className="font-grotesk text-[11px] font-bold tracking-[0.25em] text-[#ff8a6b]">
                      {rec.genre} · {rec.year} · {rec.grade}
                    </p>
                    <h2 className="mt-3 font-mincho text-[clamp(32px,4vw,52px)] leading-[1.2] font-extrabold">{rec.title}</h2>
                    <p className="mt-2 text-[16px] opacity-75">{rec.artist}</p>
                    <p className="mt-5 text-[14px] leading-[1.9] opacity-80">{rec.note}</p>
                    <ol className="mt-6 grid grid-cols-2 gap-x-6 gap-y-1.5 border-t border-white/15 pt-4 font-grotesk text-[13px]">
                      {tracks(rec).map((t) => (
                        <li key={t.side} className="flex gap-2">
                          <span className="w-6 opacity-50">{t.side}</span>
                          <span className="flex-1 truncate">{t.name}</span>
                          <span className="opacity-50">{t.time}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <motion.button
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setPlaying((p) => !p)}
                        className="rounded-full border border-white/30 px-5 py-2.5 text-[13px] font-bold"
                        aria-pressed={playing}
                      >
                        {playing ? "■ 針を上げる" : "▶ 針を落とす"}
                      </motion.button>
                      <div className="flex rounded-full border border-white/20 p-0.5 font-grotesk text-[11px]">
                        {[33.3, 45].map((v) => (
                          <button
                            key={v}
                            onClick={() => setRpm(v)}
                            className={`rounded-full px-3 py-2 ${rpm === v ? "bg-white text-[#1b1714]" : ""}`}
                            aria-pressed={rpm === v}
                          >
                            {v === 45 ? "45" : "33⅓"}
                          </button>
                        ))}
                      </div>
                      <span className="text-[12px] opacity-55">♪ 音が出ます。盤をつかむと音も止まり、45回転にすると速く高く鳴ります</span>
                    </div>
                    <div className="mt-8 flex items-center justify-between gap-4 border-t border-white/15 pt-5">
                      <p className="font-grotesk text-[34px] font-bold">{yen(rec.price)}</p>
                      <div className="flex gap-2">
                        <Magnetic>
                          <button
                            onClick={() => setHold((h) => (h.includes(rec.id) ? h.filter((x) => x !== rec.id) : [...h, rec.id]))}
                            className={`rounded-full px-6 py-3 text-[14px] font-bold ${hold.includes(rec.id) ? "bg-white text-[#1b1714]" : "bg-[#c8452c] text-white"}`}
                          >
                            {hold.includes(rec.id) ? "取り置き中 ✓" : "取り置きする"}
                          </button>
                        </Magnetic>
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  onClick={close}
                  className="fixed top-[18px] right-5 z-10 rounded-full bg-white/10 px-4 py-2.5 text-[12px] font-bold tracking-[0.1em] backdrop-blur"
                  aria-label="閉じる"
                >
                  ✕ CLOSE
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
