"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { STEPS, TRACKS, engine, type Track } from "./engine";

const BPM = 100;
const LEVELS: { name: string; tracks: Track[] }[] = [
  { name: "初級", tracks: ["kick"] },
  { name: "中級", tracks: ["kick", "snare"] },
  { name: "上級", tracks: ["kick", "snare", "hat"] },
];

type Grid = Record<Track, boolean[]>;
const empty = (): Grid => ({ kick: Array(STEPS).fill(false), snare: Array(STEPS).fill(false), hat: Array(STEPS).fill(false), bass: Array(STEPS).fill(false) });
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** それらしく聞こえる問題をつくる。キックは1拍目を必ず、スネアは2・4拍目を基本に、少しだけ崩す */
function makeQuestion(level: number): Grid {
  const g = empty();
  const on = (t: Track, steps: number[]) => steps.forEach((s) => (g[t][s] = true));
  on("kick", [0, ...pick([[8], [8, 10], [6, 8], [8, 11], [3, 8, 14], [10], [6, 10, 11]])]);
  if (Math.random() < 0.5) on("kick", [pick([4, 12, 14])]);
  if (level >= 1) {
    on("snare", [4, 12]);
    if (Math.random() < 0.6) on("snare", [pick([7, 15, 14, 9])]);
    g.kick[4] = g.kick[12] = false;
  }
  if (level >= 2) on("hat", pick([[2, 6, 10, 14], [0, 2, 4, 6, 8, 10, 12, 14], [2, 6, 10, 13, 14], [0, 3, 6, 8, 11, 14]]));
  return g;
}

// 耳コピ道場：お手本のリズムを聴いて、同じものを打ち込む。答え合わせで、合っていた音・足りない音・余計な音がわかる
export default function Ear({ onBeforePlay }: { onBeforePlay: () => void }) {
  const [level, setLevel] = useState(0);
  const [q, setQ] = useState<Grid | null>(null);
  const [mine, setMine] = useState<Grid>(empty);
  const [checked, setChecked] = useState(false);
  const [head, setHead] = useState(-1);
  const [busy, setBusy] = useState<"q" | "me" | null>(null);
  const [streak, setStreak] = useState(0);
  const raf = useRef(0);

  useEffect(() => setQ(makeQuestion(0)), []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const tracks = LEVELS[level].tracks;

  const play = async (g: Grid, who: "q" | "me") => {
    if (busy) return;
    onBeforePlay();
    setBusy(who);
    const loops = 2;
    const { t0, dur } = await engine.preview(g, BPM, loops);
    const end = t0 + dur * STEPS * loops;
    const tick = () => {
      const now = engine.now();
      if (now >= end) {
        setHead(-1);
        setBusy(null);
        return;
      }
      setHead(now < t0 ? -1 : Math.floor((now - t0) / dur) % STEPS);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const next = (lv = level) => {
    setQ(makeQuestion(lv));
    setMine(empty());
    setChecked(false);
  };

  const flip = (t: Track, s: number) => {
    if (checked) return;
    setMine((m) => ({ ...m, [t]: m[t].map((v, i) => (i === s ? !v : v)) }));
    if (!mine[t][s]) engine.live(t);
  };

  // 採点：お手本にある音のうち当てた数から、余計に置いた数を引く
  let hit = 0;
  let total = 0;
  let extra = 0;
  if (q)
    tracks.forEach((t) =>
      q[t].forEach((v, s) => {
        if (v) total++;
        if (v && mine[t][s]) hit++;
        if (!v && mine[t][s]) extra++;
      }),
    );
  const score = total ? Math.max(0, Math.round(((hit - extra) / total) * 100)) : 0;

  const check = () => {
    setChecked(true);
    setStreak((n) => (score === 100 ? n + 1 : 0));
  };

  return (
    <section className="px-[5vw] py-[12vh]" data-ear>
      <div className="mx-auto max-w-[1000px] rounded-[26px] border border-white/10 bg-[#100e17]/85 p-[clamp(18px,3vw,40px)] backdrop-blur-[16px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.3em] text-[#ffd23a]">EAR TRAINING</p>
            <h2 className="mt-3 font-syne text-[clamp(26px,3.4vw,44px)] leading-[1.3] font-extrabold">耳コピ道場</h2>
            <p className="mt-3 max-w-[520px] text-[14px] leading-[1.9] opacity-75">お手本のリズムを聴いて、同じように打ち込んでください。何度聴いてもかまいません。</p>
          </div>
          <div className="flex gap-1 rounded-full bg-white/6 p-1">
            {LEVELS.map((l, i) => (
              <button
                key={l.name}
                onClick={() => (setLevel(i), next(i), setStreak(0))}
                className={`rounded-full px-4 py-2 text-[12px] font-bold ${level === i ? "bg-[#f1eee8] text-[#07060c]" : "opacity-70"}`}
              >
                {l.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 overflow-x-auto" data-lenis-prevent>
          <div className="flex min-w-[600px] flex-col gap-1.5">
            {TRACKS.filter((t) => tracks.includes(t.key)).map((t) => (
              <div key={t.key} className="flex items-center gap-2">
                <span className="w-12 shrink-0 font-mono text-[10px] opacity-60">{t.name}</span>
                <div className="grid flex-1 grid-cols-16 gap-1">
                  {mine[t.key].map((on, s) => {
                    const ans = q?.[t.key][s] ?? false;
                    // 答え合わせのあと：当たり＝塗り、足りない＝枠だけ、余計＝×
                    const state = !checked ? (on ? "on" : "off") : on && ans ? "hit" : ans ? "miss" : on ? "extra" : "off";
                    return (
                      <button
                        key={s}
                        onClick={() => flip(t.key, s)}
                        className={`relative grid aspect-square place-items-center rounded-[5px] text-[12px] font-bold ${s % 4 === 0 ? "ml-0.5" : ""}`}
                        style={{
                          background: state === "on" || state === "hit" ? t.color : head === s ? "rgba(255,255,255,0.22)" : s % 8 < 4 ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.04)",
                          boxShadow: state === "miss" ? `inset 0 0 0 2px ${t.color}` : "none",
                        }}
                        aria-label={`${t.name} ${s + 1}`}
                        aria-pressed={on}
                      >
                        {state === "extra" && <span className="text-[#ff5b3a]">×</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="w-12 shrink-0" />
              <div className="grid flex-1 grid-cols-16 gap-1">
                {Array.from({ length: STEPS }, (_, s) => (
                  <span key={s} className={`h-1 rounded-full ${head === s ? (busy === "q" ? "bg-[#ffd23a]" : "bg-[#5ef0c8]") : "bg-white/8"}`} />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => q && play(q, "q")} disabled={!!busy} className="rounded-full bg-[#ffd23a] px-6 py-3 text-[13px] font-bold text-[#07060c] disabled:opacity-50">
            {busy === "q" ? "♪ お手本を再生中…" : "▶ お手本を聴く"}
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => play(mine, "me")} disabled={!!busy} className="rounded-full border border-white/25 px-6 py-3 text-[13px] font-bold disabled:opacity-50">
            {busy === "me" ? "♪ 再生中…" : "自分のを聴く"}
          </motion.button>
          {!checked ? (
            <button onClick={check} className="ml-auto rounded-full bg-[#f1eee8] px-6 py-3 text-[13px] font-bold text-[#07060c]">
              答え合わせ
            </button>
          ) : (
            <button onClick={() => next()} className="ml-auto rounded-full bg-[#f1eee8] px-6 py-3 text-[13px] font-bold text-[#07060c]">
              次の問題 →
            </button>
          )}
        </div>

        <AnimatePresence>
          {checked && (
            <motion.div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-white/10 pt-5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="font-syne text-[48px] leading-none font-extrabold" style={{ color: score === 100 ? "#5ef0c8" : score >= 60 ? "#ffd23a" : "#ff5b3a" }}>
                {score}
                <small className="text-[16px]">点</small>
              </p>
              <p className="text-[14px] leading-[1.8]">
                {score === 100 ? `完璧です。${streak >= 2 ? `${streak}問連続！` : ""}` : score >= 60 ? "おしい。枠だけのマスが、聴き逃した音です。" : "もう一度お手本を聴いてみましょう。×は余計な音です。"}
                <br />
                <span className="text-[12px] opacity-60">
                  当たり {hit}/{total} · 余計 {extra}
                </span>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
