"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { hanaState, MONTHS } from "./state";

const WORDS = ["届く", "届かない"] as const;
const newCount = () => 9 + Math.floor(Math.random() * 7);

// 花占い：花びらを1枚ずつ摘むと「届く／届かない」が交互に出る。最後の1枚で、贈る花束をすすめる
export default function Uranai({ month }: { month: number }) {
  const m = MONTHS[month];
  const [count, setCount] = useState(11);
  const [gone, setGone] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [seed, setSeed] = useState(0);
  const left = count - gone.length;
  const last = gone.length ? WORDS[(gone.length - 1) % 2] : null;
  const done = left === 0;

  const pluck = (i: number) => {
    if (gone.includes(i)) return;
    hanaState.gust = 1;
    setGone((g) => [...g, i]);
  };

  const again = () => {
    setCount(newCount());
    setGone([]);
    setSeed((s) => s + 1);
  };

  return (
    <section className="px-[7vw] py-[14vh]" data-uranai>
      <div className="grid items-center gap-10 rounded-[28px] border border-[#3a2a2e]/10 bg-white/60 p-[clamp(20px,4vw,48px)] backdrop-blur-[12px] lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="relative mx-auto aspect-square w-[min(80vw,400px)]">
          <svg viewBox="-200 -200 400 400" className="size-full overflow-visible">
            {Array.from({ length: count }, (_, i) => {
              const a = (i / count) * 360;
              const off = gone.includes(i);
              return (
                // 回転は外側の g に固定し、内側だけを動かす（SVG の transform-origin に頼らないため）
                <g key={`${seed}-${i}`} transform={`rotate(${a})`}>
                  <motion.g
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={off ? { opacity: 0, y: -240, x: 50, rotate: 70, scale: 0.8 } : { opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 }}
                    transition={off ? { duration: 1.2, ease: "easeIn" } : { delay: i * 0.03, type: "spring", stiffness: 200, damping: 18 }}
                    onClick={() => pluck(i)}
                    className="cursor-pointer"
                  >
                    <path
                      d="M0 -26 C -34 -70, -30 -140, 0 -168 C 30 -140, 34 -70, 0 -26 Z"
                      fill={m.color}
                      stroke="#ffffff"
                      strokeOpacity={0.7}
                      strokeWidth={2}
                      className="transition-[filter] hover:brightness-110"
                    />
                    <path d="M0 -40 L0 -150" stroke={m.inner} strokeOpacity={0.35} strokeWidth={1.5} />
                  </motion.g>
                </g>
              );
            })}
            <circle r={36} fill={m.inner} />
            <circle r={36} fill="url(#uranai-dots)" opacity={0.5} />
            <defs>
              <pattern id="uranai-dots" width={8} height={8} patternUnits="userSpaceOnUse">
                <circle cx={4} cy={4} r={1.6} fill="#3a2a2e" opacity={0.35} />
              </pattern>
            </defs>
          </svg>
          <AnimatePresence mode="popLayout">
            {last && !done && (
              <motion.p
                key={gone.length}
                className="pointer-events-none absolute inset-x-0 -bottom-4 text-center font-mincho text-[clamp(28px,4vw,44px)] font-extrabold text-[#d9577a]"
                initial={{ opacity: 0, y: 16, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16 }}
              >
                {last}…
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div>
          <p className="font-serif text-[14px] tracking-[0.15em] text-[#d9577a] italic">Hana-uranai</p>
          <h2 className="mt-2 font-mincho text-[clamp(28px,3.6vw,48px)] leading-[1.4] font-extrabold">花びらを一枚ずつ、摘んでみる。</h2>
          <p className="mt-4 max-w-[480px] leading-[2] text-[#3a2a2e]/75">
            思い浮かべた人に、気持ちは届くでしょうか。{m.m}月の{m.name}で占います。花びらを1枚ずつクリックして、最後の1枚まで。
          </p>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 12))}
            placeholder="思い浮かべる人（なくても大丈夫）"
            aria-label="思い浮かべる人"
            className="mt-6 w-full max-w-[360px] border-b border-[#3a2a2e]/25 bg-transparent py-2 outline-none focus:border-[#d9577a]"
          />
          <p className="mt-4 text-[13px] text-[#3a2a2e]/55">残りの花びら：{done ? 0 : "？"} 枚</p>

          <AnimatePresence>
            {done && (
              <motion.div className="mt-6 rounded-2xl bg-white/80 p-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="font-mincho text-[clamp(26px,3vw,36px)] font-extrabold text-[#d9577a]">{last === "届く" ? "届く。" : "届かない…？"}</p>
                <p className="mt-3 leading-[1.9]">
                  {last === "届く"
                    ? `${name ? `${name}さんに、` : ""}いまが伝えどきです。花言葉「${m.word}」の${m.name}を中心に、告白の花束を組みましょう。`
                    : `花占いは、ただの偶然です。${name ? `${name}さんへの` : ""}気持ちは、花束と一言のカードで後押しできます。`}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href="#builder" className="rounded-full bg-[#d9577a] px-5 py-2.5 text-[13px] font-bold text-white">
                    花束をつくる ↓
                  </a>
                  <button onClick={again} className="rounded-full border border-[#3a2a2e]/20 px-5 py-2.5 text-[13px]">
                    もう一輪で占う
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
