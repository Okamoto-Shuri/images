"use client";

import { useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { SHOPS } from "./map";

export const GOAL = 5;

// 福引きの玉。色で賞が決まる
const PRIZES = [
  { color: "#e8b429", name: "特賞", body: "商店街で使えるお買いもの券 3,000円分", p: 0.03 },
  { color: "#d9573b", name: "1等", body: "鯛焼き なみへい の鯛焼き 5枚", p: 0.12 },
  { color: "#3b6fd9", name: "2等", body: "肉のたかはし の揚げたてメンチカツ", p: 0.25 },
  { color: "#f4f1ea", name: "参加賞", body: "商店街のポケットティッシュ", p: 0.6 },
];

const draw = () => {
  let r = Math.random();
  for (const p of PRIZES) if ((r -= p.p) < 0) return p;
  return PRIZES[PRIZES.length - 1];
};

// 判子の1文字
const SEAL: Record<string, string> = {
  niku: "肉",
  taiyaki: "鯛",
  tori: "鳥",
  tomoshibi: "灯",
  coffee: "珈",
  botan: "釦",
  suzume: "雀",
  someya: "染",
  take: "竹",
  hotaru: "蛍",
  mike: "猫",
  yu: "湯",
  temple: "寺",
  dandan: "坂",
};

/** お店の判子。朱肉で押したような丸印 */
export function Hanko({ id, size = 44, rot = 0 }: { id: string; size?: number; rot?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full border-[2.5px] border-[#c8322a] font-mincho font-extrabold text-[#c8322a]"
      style={{ width: size, height: size, fontSize: size * 0.48, transform: `rotate(${rot}deg)`, opacity: 0.88 }}
    >
      {SEAL[id] ?? SHOPS.find((x) => x.id === id)?.name.slice(0, 1)}
    </span>
  );
}

/** 押した順に、少しずつ傾きを変える（決まった値にして、描き直しても動かないように） */
export const tilt = (i: number) => ((i * 37) % 30) - 15;

// スタンプ台紙と福引き：開いているお店で押したスタンプが5つたまると、ガラポンを回せる
export default function StampCard({ stamps, night, onUsed }: { stamps: string[]; night: boolean; onUsed: () => void }) {
  const [open, setOpen] = useState(false);
  const [gara, setGara] = useState(false);
  const [prize, setPrize] = useState<(typeof PRIZES)[number] | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [drum, animate] = useAnimate();

  const spin = async () => {
    if (spinning || prize) return;
    setSpinning(true);
    await animate(drum.current, { rotate: [0, 720 + 45] }, { duration: 1.8, ease: [0.3, 0.1, 0.2, 1] });
    setPrize(draw());
    setSpinning(false);
  };

  const close = () => {
    if (prize) onUsed();
    setGara(false);
    setPrize(null);
  };

  const full = stamps.length >= GOAL;
  const bg = night ? "rgba(27,31,51,0.88)" : "rgba(255,250,240,0.92)";

  return (
    <>
      <motion.div
        layout
        className="absolute top-[78px] right-4 w-[min(260px,calc(100vw-32px))] rounded-[20px] p-3 shadow-[0_16px_40px_rgba(40,20,10,0.18)] backdrop-blur-[14px] sm:right-6 max-sm:top-[218px]"
        style={{ background: bg }}
      >
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 px-1 text-left" aria-expanded={open}>
          <span className="text-[12px] font-bold">
            スタンプラリー
            <span className="ml-2 font-grotesk text-[#d9573b]">
              {Math.min(stamps.length, GOAL)}/{GOAL}
            </span>
          </span>
          <span className="text-[11px] opacity-60">{open ? "たたむ" : "台紙を見る"}</span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div key="card" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <p className="mt-2 px-1 text-[11px] leading-[1.7] opacity-70">営業中のお店のピンを押して、カードの「スタンプを押す」から。5つで福引きが1回引けます。</p>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {Array.from({ length: GOAL }, (_, i) => (
                  <span key={i} className="grid aspect-square place-items-center rounded-full border border-dashed border-current/25">
                    {stamps[i] && (
                      <motion.span initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                        <Hanko id={stamps[i]} size={38} rot={tilt(i)} />
                      </motion.span>
                    )}
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {full && (
          <motion.button
            onClick={() => setGara(true)}
            className="mt-3 w-full rounded-full bg-[#d9573b] py-2.5 text-[13px] font-bold text-white"
            initial={{ scale: 0.8 }}
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.4 }}
          >
            福引きを回す！
          </motion.button>
        )}
      </motion.div>

      <AnimatePresence>
        {gara && (
          <motion.div
            key="gara"
            className="absolute inset-0 z-20 grid place-items-center bg-[#1b1f33]/60 p-4 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="w-[min(380px,100%)] rounded-[26px] bg-[#fffaf0] p-6 text-center text-[#1b1f33] shadow-2xl"
              initial={{ y: 40, scale: 0.9 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 20, opacity: 0 }}
            >
              <p className="text-[11px] font-bold tracking-[0.25em] text-[#d9573b]">夕やけ坂 大福引き</p>
              <svg viewBox="0 0 200 180" className="mx-auto mt-3 w-[220px]" aria-hidden>
                {/* 台 */}
                <path d="M40 170 L70 110 L130 110 L160 170 Z" fill="#b5482f" />
                <g ref={drum} style={{ transformOrigin: "100px 80px", transformBox: "view-box" }}>
                  <polygon
                    points={Array.from({ length: 8 }, (_, i) => {
                      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
                      return `${(100 + Math.cos(a) * 62).toFixed(2)},${(80 + Math.sin(a) * 62).toFixed(2)}`;
                    }).join(" ")}
                    fill="#d9573b"
                    stroke="#8e2f1f"
                    strokeWidth={4}
                  />
                  <polygon
                    points={Array.from({ length: 8 }, (_, i) => {
                      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
                      return `${(100 + Math.cos(a) * 40).toFixed(2)},${(80 + Math.sin(a) * 40).toFixed(2)}`;
                    }).join(" ")}
                    fill="none"
                    stroke="#f2c14e"
                    strokeWidth={3}
                  />
                  <circle cx={100} cy={80} r={8} fill="#f2c14e" />
                  <line x1={100} y1={80} x2={100} y2={30} stroke="#8e2f1f" strokeWidth={5} strokeLinecap="round" />
                </g>
                {/* 受け皿 */}
                <rect x={128} y={150} width={50} height={10} rx={5} fill="#8e2f1f" />
                <AnimatePresence>
                  {prize && (
                    <motion.circle
                      cx={150}
                      r={9}
                      fill={prize.color}
                      stroke="#1b1f33"
                      strokeWidth={1.5}
                      initial={{ cy: 110, cx: 140 }}
                      animate={{ cy: 141, cx: 153 }}
                      transition={{ type: "spring", stiffness: 300, damping: 9 }}
                    />
                  )}
                </AnimatePresence>
              </svg>
              <AnimatePresence mode="wait">
                {prize ? (
                  <motion.div key="prize" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.4 } }}>
                    <p className="mt-2 font-mincho text-[30px] font-extrabold" style={{ color: prize.color === "#f4f1ea" ? "#1b1f33" : prize.color }}>
                      {prize.name === "特賞" ? "🎉 " : ""}
                      {prize.name}
                    </p>
                    <p className="mt-1 text-[14px]">{prize.body}</p>
                    <button onClick={close} className="mt-5 rounded-full bg-[#1b1f33] px-6 py-2.5 text-[13px] font-bold text-white">
                      台紙を新しくする
                    </button>
                  </motion.div>
                ) : (
                  <motion.div key="spin" exit={{ opacity: 0 }}>
                    <button onClick={spin} disabled={spinning} className="mt-4 rounded-full bg-[#d9573b] px-8 py-3 text-[14px] font-bold text-white disabled:opacity-60">
                      {spinning ? "ガラガラ…" : "ハンドルを回す"}
                    </button>
                    <p className="mt-3 text-[11px] opacity-60">特賞 3% · 1等 12% · 2等 25%</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
