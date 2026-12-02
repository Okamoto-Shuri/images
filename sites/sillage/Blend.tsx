"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import { NOTES, sillageState } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 調香台の香料。note は 0 トップ / 1 ミドル / 2 ラスト。word は香水の名前に使う
const MATERIALS = [
  { id: "berg", name: "ベルガモット", note: 0, color: "#f4e27a", word: "光" },
  { id: "yuzu", name: "ゆず", note: 0, color: "#e3f07a", word: "冬至" },
  { id: "mint", name: "ミント", note: 0, color: "#b8f0a0", word: "風" },
  { id: "jas", name: "ジャスミン", note: 1, color: "#fff0c8", word: "庭" },
  { id: "iris", name: "イリス", note: 1, color: "#b690d8", word: "午後" },
  { id: "rose", name: "ばら", note: 1, color: "#f2a7c8", word: "手紙" },
  { id: "sandal", name: "白檀", note: 2, color: "#e7a868", word: "書斎" },
  { id: "musk", name: "ムスク", note: 2, color: "#e8dcd0", word: "肌" },
  { id: "amber", name: "アンバー", note: 2, color: "#c9772e", word: "灯" },
];
const MAX = 12;
const TIME_WORD = ["朝の", "昼下がりの", "夜更けの"];

type Drops = Record<string, number>;

// 調香台：香料を1滴ずつ落として、自分だけの香りをつくる。背景の粒子がその香りの色になり、肌にのせると時間とともに移ろう
export default function Blend() {
  const [drops, setDrops] = useState<Drops>({});
  const [phase, setPhase] = useState(-1);
  const section = useRef<HTMLElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const total = Object.values(drops).reduce((a, b) => a + b, 0);

  // 節に入っているあいだだけ、背景を自分の香りにする
  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top 60%",
      end: "bottom 40%",
      onToggle: (self) => (sillageState.mix = self.isActive && total > 0 ? 1 : 0),
    });
    return () => {
      st.kill();
      sillageState.mix = 0;
    };
  }, [total]);

  // ノートごとに、いちばん多く落とした2つの香料の色を背景へ渡す
  const custom = [0, 1, 2].map((n) => {
    const list = MATERIALS.filter((m) => m.note === n && drops[m.id]).sort((a, b) => drops[b.id] - drops[a.id]);
    if (!list.length) return [...NOTES[n].colors];
    return [list[0].color, (list[1] ?? list[0]).color];
  });
  useEffect(() => {
    sillageState.custom = custom;
    if (total > 0) sillageState.mix = 1;
  });

  useEffect(() => () => void tl.current?.kill(), []);

  const add = (id: string) => {
    if (total >= MAX) return;
    setDrops((d) => ({ ...d, [id]: (d[id] ?? 0) + 1 }));
  };

  // 肌にのせる：トップ → ミドル → ラストと、時間の流れを早回しで見せる
  const wear = () => {
    tl.current?.kill();
    const o = { n: 0 };
    sillageState.note = 0;
    setPhase(0);
    tl.current = gsap.timeline().to(o, {
      n: 2,
      duration: 7,
      ease: "none",
      onUpdate: () => {
        sillageState.note = o.n;
        setPhase(Math.round(o.n));
      },
    });
  };

  const perNote = [0, 1, 2].map((n) => MATERIALS.filter((m) => m.note === n).reduce((s, m) => s + (drops[m.id] ?? 0), 0));
  const top = MATERIALS.reduce((best, m) => ((drops[m.id] ?? 0) > (drops[best.id] ?? 0) ? m : best), MATERIALS[0]);
  const heavy = perNote.indexOf(Math.max(...perNote));
  const name = total ? `${TIME_WORD[heavy]}${top.word}` : "—";
  const missing = perNote.findIndex((v) => v === 0);
  const advice =
    total === 0
      ? "香料の瓶をクリックすると、1滴ずつ落ちます。"
      : missing === 0
        ? "トップがないと、最初のひと吹きが重たく感じます。"
        : missing === 1
          ? "ミドルがないと、香りが途中でとぎれます。"
          : missing === 2
            ? "ラストがないと、1時間ほどで消えてしまいます。"
            : "3つの層がそろいました。肌にのせてみてください。";

  return (
    <section ref={section} className="px-[7vw] py-[12vh]" data-blend>
      <div className="grid gap-10 rounded-[28px] border border-[#e7c6a4]/15 bg-[#120e14]/70 p-[clamp(22px,4vw,48px)] backdrop-blur-[12px] lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="font-serif text-[16px] tracking-[0.1em] text-[#e7c6a4] italic">Blending table</p>
          <h2 className="mt-3 font-mincho text-[clamp(28px,3.4vw,46px)] leading-[1.45] font-semibold">調香台で、ひと瓶を。</h2>
          <p className="mt-3 text-[14px] leading-[1.9] opacity-75">{advice}</p>
          {[0, 1, 2].map((n) => (
            <div key={n} className="mt-6">
              <p className="font-serif text-[13px] italic" style={{ color: NOTES[n].colors[0] }}>
                {NOTES[n].label} — {NOTES[n].ja}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {MATERIALS.filter((m) => m.note === n).map((m) => (
                  <motion.button
                    key={m.id}
                    onClick={() => add(m.id)}
                    whileTap={{ scale: 0.92, y: 4 }}
                    disabled={total >= MAX}
                    className="relative flex flex-col items-center gap-2 rounded-2xl border border-[#e7c6a4]/15 bg-white/5 py-4 text-[13px] disabled:opacity-40"
                  >
                    <span className="relative block h-10 w-7 rounded-t-[10px] rounded-b-md border border-white/40 bg-white/10">
                      <span className="absolute inset-x-0 bottom-0 rounded-b-md" style={{ height: "60%", background: m.color, opacity: 0.8 }} />
                    </span>
                    {m.name}
                    {!!drops[m.id] && (
                      <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full text-[11px] font-bold text-[#120e14]" style={{ background: m.color }}>
                        {drops[m.id]}
                      </span>
                    )}
                  </motion.button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col">
          {/* 香りのピラミッド：上からトップ・ミドル・ラスト。落とした滴の数だけ層が太る */}
          <div className="mx-auto mt-4 flex w-[min(100%,300px)] flex-col items-center gap-1">
            {[0, 1, 2].map((n) => (
              <motion.div
                key={n}
                className="flex items-center justify-center overflow-hidden text-[11px] text-[#120e14]"
                style={{ width: `${40 + n * 30}%`, background: `linear-gradient(90deg, ${custom[n][0]}, ${custom[n][1]})` }}
                animate={{ height: 18 + perNote[n] * 9, opacity: perNote[n] ? 1 : 0.2 }}
              >
                {perNote[n] ? `${perNote[n]}滴` : ""}
              </motion.div>
            ))}
          </div>
          <p className="mt-4 text-center text-[12px] opacity-60">
            {total} / {MAX} 滴
          </p>
          <div className="mt-6 rounded-2xl border border-[#e7c6a4]/20 p-6 text-center">
            <p className="font-serif text-[12px] tracking-[0.3em] opacity-60">YOUR SILLAGE</p>
            <p className="mt-2 font-mincho text-[clamp(28px,3vw,40px)]">{name}</p>
            <AnimatePresence mode="wait">
              {phase >= 0 && (
                <motion.p key={phase} className="mt-2 text-[13px]" style={{ color: NOTES[phase].colors[0] }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  {NOTES[phase].time} · {NOTES[phase].ja}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button onClick={wear} disabled={!total} className="flex-1 rounded-full bg-[#e7c6a4] px-5 py-3 text-[14px] font-bold text-[#120e14] disabled:opacity-40">
              肌にのせてみる
            </button>
            <button onClick={() => setDrops({})} className="rounded-full border border-[#e7c6a4]/30 px-5 py-3 text-[14px]">
              捨てる
            </button>
          </div>
          <p className="mt-4 text-[12px] leading-[1.8] opacity-55">この配合で、10mL のオードパルファムを調香します。¥6,600（瓶に名前を刻印できます）</p>
        </div>
      </div>
    </section>
  );
}
