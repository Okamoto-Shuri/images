"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { kigiState, WOODS } from "./state";

// 暮らしの中で起きそうなこと。年数のスライダーがその年を越えると出てくる
const MEMORIES = [
  { y: 0, t: "届いた日。まだ木の香りが強い。" },
  { y: 2, t: "引っ越し。新しい部屋でも、窓ぎわの同じ位置に。" },
  { y: 5, t: "子どもがクレヨンで落書き。紙やすりで消えました。" },
  { y: 9, t: "座面の布がすり切れて、無料で張り替え。" },
  { y: 14, t: "脚のぐらつきを工房で締め直し。点検は一生無料です。" },
  { y: 20, t: "巣立った子の部屋へ。椅子も、次の家族のものに。" },
];

const CHANGE: Record<string, string> = {
  oak: "日に当たるほど黄みが増し、飴色に深まっていきます。",
  walnut: "濃いチョコレート色が、少しずつ明るく柔らかな茶色に。",
  cherry: "淡いピンクから、数年で深い赤褐色へ。いちばん変わる木です。",
  ash: "白っぽい肌が、はちみつのような色になります。",
};

// 経年変化：年数を進めると、背景の椅子の木と布が、その年数ぶん使い込んだ色になる
export default function Aging({ wood }: { wood: number }) {
  const [years, setYears] = useState(0);
  const [playing, setPlaying] = useState(false);
  const tween = useRef<gsap.core.Tween | null>(null);
  const w = WOODS[wood];

  useEffect(() => {
    kigiState.years = years;
  }, [years]);
  useEffect(
    () => () => {
      tween.current?.kill();
      kigiState.years = 0;
    },
    []
  );

  const play = () => {
    if (playing) {
      tween.current?.kill();
      setPlaying(false);
      return;
    }
    const o = { y: years >= 20 ? 0 : years };
    setPlaying(true);
    tween.current = gsap.to(o, { y: 20, duration: (20 - o.y) * 0.45, ease: "none", onUpdate: () => setYears(Math.round(o.y * 10) / 10), onComplete: () => setPlaying(false) });
  };

  const memory = [...MEMORIES].reverse().find((m) => years >= m.y)!;

  return (
    <div className="mt-8 border-t border-[#3b2a1d]/10 pt-6" data-aging>
      <p className="flex items-baseline justify-between text-[13px] font-bold">
        <span>経年変化を見る</span>
        <span className="font-serif text-[26px] font-normal">
          {Math.floor(years)}
          <small className="ml-1 font-jp text-[12px]">年後</small>
        </span>
      </p>
      <input
        type="range"
        min={0}
        max={20}
        step={0.1}
        value={years}
        onChange={(e) => {
          tween.current?.kill();
          setPlaying(false);
          setYears(Number(e.target.value));
        }}
        className="mt-2 w-full accent-[#6b4a2f]"
        aria-label="使った年数"
      />
      <div className="mt-1 flex justify-between text-[11px] opacity-50">
        <span>新品</span>
        <span>10年</span>
        <span>20年</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="flex h-10 flex-1 overflow-hidden rounded-lg">
          <span className="flex-1" style={{ background: w.color }} />
          <span className="flex-1 transition-[background]" style={{ background: `color-mix(in srgb, ${w.aged} ${(years / 20) * 100}%, ${w.color})` }} />
        </div>
        <button onClick={play} className="rounded-full bg-[#3b2a1d] px-4 py-2 text-[12px] text-[#fbf7f0]">
          {playing ? "■ 止める" : "▶ 20年を早送り"}
        </button>
      </div>
      <p className="mt-3 text-[13px] leading-[1.8] text-[#3b2a1d]/70">{CHANGE[w.id]}</p>
      <AnimatePresence mode="wait">
        <motion.p
          key={memory.y}
          className="mt-3 rounded-xl bg-[#3b2a1d]/5 px-4 py-3 text-[14px] leading-[1.7]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
        >
          <span className="mr-2 font-serif text-[#6b4a2f]">{memory.y}年目</span>
          {memory.t}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
