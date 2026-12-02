"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { focalLength, focalState, view } from "./state";

const FRAMES = 12;
const STOCKS = [
  { key: "color", name: "カラー", filter: "saturate(1.1) contrast(1.05) sepia(0.12)" },
  { key: "mono", name: "モノクロ", filter: "grayscale(1) contrast(1.25) brightness(1.05)" },
  { key: "posi", name: "ポジ", filter: "saturate(1.55) contrast(1.18) hue-rotate(-8deg)" },
] as const;

type Shot = { url: string; f: number; mm: number; dist: number; stock: number };

/** 機械式シャッターの音：先幕と後幕の2回、短いノイズを鳴らす */
function click(ctx: AudioContext) {
  const len = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  [0, 0.07].forEach((at, k) => {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = k ? 2400 : 3800;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = k ? 0.5 : 0.8;
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(ctx.currentTime + at);
  });
}

// 試写室のフィルム：シャッターを切ると、いまの画面がフィルムに写る。12枚撮りきったらベタ焼きで見返せる
export default function Film() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [stock, setStock] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [blink, setBlink] = useState(0);
  const audio = useRef<AudioContext | null>(null);

  useEffect(
    () => () => {
      audio.current?.close();
      focalState.shoot = null;
    },
    [],
  );

  const shoot = () => {
    if (shots.length >= FRAMES || focalState.shoot) return;
    audio.current ??= new AudioContext();
    click(audio.current);
    setBlink((n) => n + 1);
    const meta = { f: view.f, mm: focalLength(view.fov), dist: focalState.distance, stock };
    focalState.shoot = (url) => setShots((s) => [...s, { url, ...meta }]);
  };

  const left = FRAMES - shots.length;
  const last = shots[shots.length - 1];

  return (
    <div className="mt-6 border-t border-white/15 pt-5">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold tracking-[0.15em] opacity-70">フィルム</p>
        <div className="flex gap-1">
          {STOCKS.map((s, i) => (
            <button
              key={s.key}
              onClick={() => setStock(i)}
              disabled={shots.length > 0}
              className={`rounded-full px-2.5 py-1 text-[11px] disabled:cursor-not-allowed ${stock === i ? "bg-[#ffcf8a] text-black" : "border border-white/20 opacity-75"}`}
              title={shots.length > 0 ? "フィルムは、撮りきってから入れ替えられます" : undefined}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <motion.button
          onClick={shoot}
          disabled={left === 0}
          whileTap={{ scale: 0.9 }}
          className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-[#f3ece2] disabled:opacity-30"
          aria-label="シャッターを切る"
        >
          <span className="size-10 rounded-full bg-[#e8463a]" />
        </motion.button>
        <button onClick={() => shots.length && setSheet(true)} className="relative h-14 flex-1 overflow-hidden rounded-md border border-white/15 bg-black/40" aria-label="ベタ焼きを見る">
          {last ? (
            <motion.img key={shots.length} src={last.url} alt="" className="size-full object-cover" style={{ filter: STOCKS[last.stock].filter }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
          ) : (
            <span className="text-[11px] opacity-50">まだ撮っていません</span>
          )}
        </button>
        <p className="w-12 text-right font-mono text-[12px] leading-tight">
          <span className="text-[20px]">{left}</span>
          <br />
          <span className="opacity-55">/ {FRAMES}</span>
        </p>
      </div>
      {left === 0 && (
        <p className="mt-3 text-[12px] leading-[1.7] text-[#ffcf8a]">
          撮りきりました。
          <button onClick={() => setSheet(true)} className="mx-1 underline underline-offset-4">
            ベタ焼きを見る
          </button>
          か、
          <button onClick={() => setShots([])} className="ml-1 underline underline-offset-4">
            新しいフィルムを入れる
          </button>
        </p>
      )}

      {typeof document !== "undefined" &&
        createPortal(
          <>
            {/* シャッター幕：一瞬だけ画面を暗くする */}
            <AnimatePresence>
              {blink > 0 && (
                <motion.div
                  key={blink}
                  className="pointer-events-none fixed inset-0 z-90 bg-black"
                  initial={{ opacity: 0.9 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                />
              )}
            </AnimatePresence>
            <AnimatePresence>
              {sheet && (
                <motion.div
                  key="sheet"
                  className="fixed inset-0 z-95 overflow-y-auto bg-[#0b0907]/95 px-[max(20px,5vw)] py-[90px] font-jp text-[#f3ece2]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  data-ui
                >
                  <div className="mx-auto max-w-[1100px]">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="font-mono text-[11px] tracking-[0.3em] text-[#7dff9b]">CONTACT SHEET</p>
                        <h2 className="mt-2 font-mincho text-[clamp(26px,3vw,40px)] font-semibold">ベタ焼き</h2>
                      </div>
                      <button onClick={() => (setSheet(false), setZoom(null))} className="rounded-full border border-white/25 px-5 py-2 text-[13px]">
                        とじる
                      </button>
                    </div>
                    {/* フィルムの帯。上下にパーフォレーションの穴 */}
                    <div className="mt-8 grid grid-cols-2 gap-x-1 gap-y-6 rounded bg-[#171310] p-3 sm:grid-cols-3 lg:grid-cols-4">
                      {shots.map((s, i) => (
                        <figure key={i} className="flex flex-col">
                          <div className="flex justify-around px-1 pb-1">
                            {Array.from({ length: 6 }, (_, k) => (
                              <i key={k} className="h-1.5 w-2.5 rounded-[2px] bg-[#0b0907]" />
                            ))}
                          </div>
                          <button onClick={() => setZoom(i)} className="block aspect-[3/2] overflow-hidden">
                            <img src={s.url} alt={`${i + 1}枚目`} className="size-full object-cover transition-transform hover:scale-105" style={{ filter: STOCKS[s.stock].filter }} />
                          </button>
                          <figcaption className="mt-1.5 flex justify-between font-mono text-[10px] text-[#ffcf8a]/80">
                            <span>{String(i + 1).padStart(2, "0")}A</span>
                            <span>
                              F{s.f.toFixed(1)} · {s.mm}mm · {s.dist > 15 ? "∞" : `${s.dist.toFixed(2)}m`}
                            </span>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                  <AnimatePresence>
                    {zoom !== null && shots[zoom] && (
                      <motion.button
                        key="zoom"
                        onClick={() => setZoom(null)}
                        className="fixed inset-0 grid place-items-center bg-black/85 p-6"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        aria-label="とじる"
                      >
                        <motion.img
                          src={shots[zoom].url}
                          alt=""
                          className="max-h-[80svh] max-w-full border-[10px] border-[#f3ece2] shadow-2xl"
                          style={{ filter: STOCKS[shots[zoom].stock].filter }}
                          initial={{ scale: 0.9 }}
                          animate={{ scale: 1 }}
                        />
                      </motion.button>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body,
        )}
    </div>
  );
}
