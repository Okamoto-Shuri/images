"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { lenisRef } from "@/lib/scroll";
import { neonGame } from "./state";

const TIME = 40;
const RANK_KEY = "neon-ranking";
const DEFAULT_RANK = [
  { name: "AKI", score: 9800 },
  { name: "RYU", score: 7200 },
  { name: "MIO", score: 5400 },
  { name: "KEN", score: 3100 },
  { name: "YUI", score: 1500 },
];
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

type Rank = { name: string; score: number; me?: boolean };

/** ピコッという短い電子音 */
function useBeep() {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close(), []);
  return (f: number, dur = 0.08, type: OscillatorType = "square") => {
    try {
      ctx.current ??= new AudioContext();
      const c = ctx.current;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, c.currentTime);
      o.frequency.exponentialRampToValueAtTime(f * 1.5, c.currentTime + dur);
      g.gain.setValueAtTime(0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch {}
  };
}

// 最初の画面のミニゲーム。マウスで車を動かしてコインを取り、ブロックを避ける（クリックの衝撃波で壊せる）
export default function Arcade() {
  const [phase, setPhase] = useState<"title" | "play" | "entry" | "rank">("title");
  const [final, setFinal] = useState(0);
  const [letters, setLetters] = useState([0, 0, 0]);
  const [cursor, setCursor] = useState(0);
  const [rank, setRank] = useState<Rank[]>(DEFAULT_RANK);
  const scoreEl = useRef<HTMLSpanElement>(null);
  const timeEl = useRef<HTMLSpanElement>(null);
  const [lives, setLives] = useState(3);
  const seen = useRef({ coins: 0, hits: 0, smashed: 0 });
  const beep = useBeep();

  useEffect(() => {
    try {
      const v = localStorage.getItem(RANK_KEY);
      if (v) setRank(JSON.parse(v));
    } catch {}
  }, []);

  // ゲーム中は毎フレーム、得点と残り時間を表示し、効果音を鳴らす
  useEffect(() => {
    if (phase !== "play") return;
    const tick = () => {
      const g = neonGame;
      const left = Math.max(0, TIME - g.elapsed);
      if (scoreEl.current) scoreEl.current.textContent = String(g.score).padStart(6, "0");
      if (timeEl.current) timeEl.current.textContent = left.toFixed(1);
      const s = seen.current;
      if (g.coins > s.coins) beep(880, 0.06);
      if (g.smashed > s.smashed) beep(220, 0.12, "sawtooth");
      if (g.hits > s.hits) {
        beep(90, 0.3, "sawtooth");
        setLives(g.lives);
      }
      Object.assign(s, { coins: g.coins, hits: g.hits, smashed: g.smashed });
      if (g.lives <= 0 || left <= 0) {
        g.playing = false;
        setFinal(g.score);
        setPhase("entry");
        beep(440, 0.4, "triangle");
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [phase, beep]);

  // 遊んでいるあいだは、道が見えるよう最初の画面のロゴと文字を消す
  useEffect(() => {
    gsap.to("[data-arcade-hide]", { autoAlpha: phase === "play" ? 0 : 1, duration: 0.4 });
  }, [phase]);

  // 名前入力：← → で文字を選び、Enter で決める（ボタンでも操作できる）
  useEffect(() => {
    if (phase !== "entry") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowDown" || e.key === "ArrowLeft") step(-1);
      else if (e.key === "Enter") commit();
      else {
        const i = ABC.indexOf(e.key.toUpperCase());
        if (i >= 0) {
          const next = letters.map((v, k) => (k === cursor ? i : v));
          setLetters(next);
          commit(next);
        }
        return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // 画面を離れたらゲームを止め、スクロールを戻す
  useEffect(
    () => () => {
      neonGame.playing = false;
      lenisRef.current?.start();
    },
    []
  );

  const start = () => {
    Object.assign(neonGame, { playing: true, elapsed: 0, score: 0, lives: 3, coins: 0, hits: 0, smashed: 0 });
    seen.current = { coins: 0, hits: 0, smashed: 0 };
    setLives(3);
    setLetters([0, 0, 0]);
    setCursor(0);
    lenisRef.current?.scrollTo(0, { immediate: true });
    lenisRef.current?.stop();
    setPhase("play");
    beep(660, 0.15);
  };

  const step = (d: number) => {
    beep(520, 0.03);
    setLetters((l) => l.map((v, k) => (k === cursor ? (v + d + ABC.length) % ABC.length : v)));
  };

  function commit(ls = letters) {
    beep(700, 0.05);
    if (cursor < 2) {
      setCursor((c) => c + 1);
      return;
    }
    const name = ls.map((i) => ABC[i]).join("");
    const next = [...rank.map(({ name, score }) => ({ name, score })), { name, score: final, me: true }].sort((a, b) => b.score - a.score).slice(0, 5);
    setRank(next);
    try {
      localStorage.setItem(RANK_KEY, JSON.stringify(next.map(({ name, score }) => ({ name, score }))));
    } catch {}
    setPhase("rank");
    lenisRef.current?.start();
  }

  const box = "border-4 border-[#00e5ff] bg-[rgba(18,0,36,0.88)] p-7 shadow-[0_0_40px_rgba(0,229,255,0.4)]";

  return (
    <>
      <AnimatePresence>
        {phase === "play" && (
          <motion.div
            className="pointer-events-none fixed inset-x-0 top-[74px] z-40 flex justify-center gap-[5vw] font-pixel text-[clamp(12px,1.4vw,18px)]"
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
          >
            <p>
              SCORE <span ref={scoreEl} className="text-[#ffb800] tabular-nums">000000</span>
            </p>
            <p className="text-[#ff2a6d]">{"♥".repeat(Math.max(0, lives))}<span className="opacity-25">{"♥".repeat(Math.max(0, 3 - lives))}</span></p>
            <p>
              TIME <span ref={timeEl} className="text-[#00e5ff] tabular-nums">{TIME}.0</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-h-[170px] flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          {phase === "title" && (
            <motion.div key="title" className="flex flex-col items-center gap-4" exit={{ opacity: 0 }}>
              <button onClick={start} className="animate-blink text-[clamp(14px,1.6vw,22px)] text-[#ffb800] [text-shadow:0_0_14px_#ffb800]" data-press>
                ▶ PRESS START
              </button>
              <p className="max-w-[520px] font-jp text-[13px] leading-[1.8] opacity-75">
                マウスで車を動かして <b className="text-[#ffb800]">コイン</b> を取り、<b className="text-[#ff2a6d]">赤いブロック</b> を避ける。クリックの衝撃波でブロックを壊せます。{TIME}秒・残機3。
              </p>
            </motion.div>
          )}
          {phase === "play" && (
            <motion.p key="play" className="font-jp text-[12px] opacity-50" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }}>
              クリックで衝撃波 ／ マウスで車線変更
            </motion.p>
          )}
          {phase === "entry" && (
            <motion.div key="entry" className={box} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-[12px] text-[#ff00aa]">GAME OVER</p>
              <p className="mt-3 text-[clamp(24px,4vw,44px)] text-[#ffb800] tabular-nums">{String(final).padStart(6, "0")}</p>
              <p className="mt-4 font-jp text-[13px]">なまえを入れてください</p>
              <div className="mt-3 flex justify-center gap-3">
                {letters.map((l, i) => (
                  <span key={i} className={`grid h-14 w-11 place-items-center border-b-4 text-[28px] ${i === cursor ? "animate-blink border-[#ffb800] text-[#ffb800]" : "border-white/40"}`}>
                    {ABC[l]}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex justify-center gap-2 text-[12px]">
                <button onClick={() => step(-1)} className="border-2 border-white/50 px-3 py-2">◀</button>
                <button onClick={() => step(1)} className="border-2 border-white/50 px-3 py-2">▶</button>
                <button onClick={() => commit()} className="border-2 border-[#ffb800] px-3 py-2 text-[#ffb800]">
                  OK
                </button>
              </div>
              <p className="mt-3 font-jp text-[11px] opacity-50">キーボードの文字キーでも入力できます</p>
            </motion.div>
          )}
          {phase === "rank" && (
            <motion.div key="rank" className={`${box} w-[min(420px,90vw)]`} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-[12px] text-[#ff00aa]">BEST 5</p>
              <ol className="mt-4 flex flex-col gap-2 text-[clamp(12px,1.4vw,16px)]">
                {rank.map((r, i) => (
                  <li key={i} className={`flex justify-between ${r.me ? "animate-blink-slow text-[#ffb800]" : ""}`}>
                    <span>
                      {i + 1}. {r.name}
                    </span>
                    <span className="tabular-nums">{String(r.score).padStart(6, "0")}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 font-jp text-[12px] leading-[1.8] opacity-75">
                {final >= 5000 ? "おみごと。採用の一次選考で、このスコアを見せてください（※架空です）。" : "スコア 5,000 を超えると、採用担当からひとこと届きます（※架空です）。"}
              </p>
              <button onClick={start} className="mt-5 text-[12px] text-[#00e5ff]">
                ▶ CONTINUE?
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
