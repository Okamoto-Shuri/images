"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

// 4コマをつくる：コマごとに表情とフキダシの形を選び、セリフを入れる。「読む」で1コマずつ現れる
type Face = "normal" | "surprise" | "angry" | "laugh";
type Bubble = "talk" | "shout" | "think";

const FACES: { key: Face; name: string }[] = [
  { key: "normal", name: "ふつう" },
  { key: "surprise", name: "おどろき" },
  { key: "angry", name: "いかり" },
  { key: "laugh", name: "わらい" },
];
const BUBBLES: { key: Bubble; name: string }[] = [
  { key: "talk", name: "話す" },
  { key: "shout", name: "叫ぶ" },
  { key: "think", name: "思う" },
];
const LABELS = ["起", "承", "転", "結"];
const TEMPLATES: { name: string; panels: { face: Face; bubble: Bubble; text: string }[] }[] = [
  {
    name: "通勤電車",
    panels: [
      { face: "normal", bubble: "talk", text: "今日こそ座れる気がする" },
      { face: "laugh", bubble: "think", text: "空いてる…！" },
      { face: "surprise", bubble: "shout", text: "えっ、逆方向！？" },
      { face: "angry", bubble: "talk", text: "…続きはコマコマで読もう" },
    ],
  },
  {
    name: "締め切り",
    panels: [
      { face: "normal", bubble: "talk", text: "原稿、あと1ページ" },
      { face: "laugh", bubble: "think", text: "余裕だな" },
      { face: "surprise", bubble: "shout", text: "締め切り今日だ！" },
      { face: "angry", bubble: "shout", text: "ペンが…速い…！" },
    ],
  },
];

/** 顔。表情ごとに、目と口と汗を描き分ける */
function Kao({ face }: { face: Face }) {
  return (
    <g stroke="#111" strokeWidth={3} strokeLinecap="round" fill="none">
      <circle cx={70} cy={110} r={34} fill="#fff" />
      <path d="M50 150 Q70 170 90 150 L96 200 H44 Z" fill="#fff" />
      {face === "normal" && (
        <>
          <circle cx={58} cy={106} r={2.5} fill="#111" />
          <circle cx={82} cy={106} r={2.5} fill="#111" />
          <path d="M62 124 H78" />
        </>
      )}
      {face === "surprise" && (
        <>
          <circle cx={58} cy={105} r={6} />
          <circle cx={82} cy={105} r={6} />
          <ellipse cx={70} cy={127} rx={5} ry={7} />
          <path d="M106 86 l8 -8 M110 98 l12 -2 M104 74 l2 -12" />
        </>
      )}
      {face === "angry" && (
        <>
          <path d="M50 96 L64 102 M90 96 L76 102" />
          <circle cx={60} cy={108} r={2.5} fill="#111" />
          <circle cx={80} cy={108} r={2.5} fill="#111" />
          <path d="M60 128 Q70 120 80 128" />
          <path d="M94 82 l6 6 m0 -6 l-6 6" stroke="#e8322b" />
        </>
      )}
      {face === "laugh" && (
        <>
          <path d="M52 106 Q58 98 64 106 M76 106 Q82 98 88 106" />
          <path d="M58 120 Q70 136 82 120 Z" fill="#111" />
        </>
      )}
    </g>
  );
}

/** フキダシ。話す＝だ円、叫ぶ＝ギザギザ、思う＝もくもく */
function Fuki({ kind }: { kind: Bubble }) {
  if (kind === "talk") return <path d="M150 20 h120 a24 24 0 0 1 24 24 v44 a24 24 0 0 1 -24 24 h-90 l-40 30 l14 -30 h-4 a24 24 0 0 1 -24 -24 v-44 a24 24 0 0 1 24 -24z" fill="#fff" stroke="#111" strokeWidth={3} />;
  if (kind === "think")
    return (
      <g fill="#fff" stroke="#111" strokeWidth={3}>
        <path d="M150 36 q10 -24 36 -14 q18 -18 44 -4 q26 -12 42 8 q26 6 18 32 q14 22 -8 38 q-4 22 -32 18 q-18 18 -44 4 q-26 12 -40 -8 q-26 -2 -22 -26 q-18 -22 6 -48z" />
        <circle cx={128} cy={132} r={8} />
        <circle cx={112} cy={150} r={5} />
      </g>
    );
  const pts = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const r = i % 2 ? 1 : 1.28;
    return `${(222 + Math.cos(a) * 80 * r).toFixed(1)},${(68 + Math.sin(a) * 48 * r).toFixed(1)}`;
  });
  return (
    <g stroke="#111" strokeWidth={3} strokeLinejoin="round" fill="#fff">
      {/* しっぽを先に描き、ギザギザの本体で根元を隠す */}
      <path d="M170 90 L118 146 L196 100 Z" />
      <polygon points={pts.join(" ")} />
    </g>
  );
}

export default function Yonkoma() {
  const [panels, setPanels] = useState(TEMPLATES[0].panels);
  const [edit, setEdit] = useState(0);
  const [reading, setReading] = useState(0); // 0: 編集中、1〜4: そのコマまで表示

  const set = (i: number, v: Partial<(typeof panels)[number]>) => setPanels((ps) => ps.map((p, k) => (k === i ? { ...p, ...v } : p)));
  const read = () => {
    setReading(1);
    [2, 3, 4].forEach((n, k) => window.setTimeout(() => setReading(n), (k + 1) * 1100));
  };
  const cur = panels[edit];

  return (
    <section className="bg-white px-[5vw] py-[14vh]" data-yonkoma>
      <p className="font-grotesk text-[11px] font-bold tracking-[0.4em] text-[#e8322b]">4-KOMA MAKER</p>
      <h2 className="mt-2 font-dela text-[clamp(34px,4.6vw,64px)] leading-tight">4コマを、つくってみる。</h2>
      <p className="mt-4 max-w-[560px] text-[14px] leading-[1.95] opacity-75">コマを選んで、表情とフキダシとセリフを決めてください。「読む」を押すと、起承転結の順に1コマずつ現れます。</p>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,420px)_1fr]">
        {/* 縦に並ぶ4コマ */}
        <div className="mx-auto flex w-full max-w-[420px] flex-col gap-3 border-4 border-[#111] bg-[#111] p-3">
          {panels.map((p, i) => {
            const shown = reading === 0 || reading > i;
            return (
              <button
                key={i}
                onClick={() => (setEdit(i), setReading(0))}
                className={`relative block bg-white text-left outline-offset-2 ${edit === i && reading === 0 ? "outline-4 outline-[#e8322b]" : ""}`}
                aria-label={`${i + 1}コマ目を編集`}
              >
                <span className="absolute top-1 left-2 z-1 font-dela text-[12px] text-[#e8322b]">{LABELS[i]}</span>
                <AnimatePresence>
                  {shown && (
                    <motion.svg key={`${i}-${reading > 0}`} viewBox="0 0 320 200" className="block w-full" initial={reading ? { opacity: 0, scale: 1.08 } : false} animate={{ opacity: 1, scale: 1 }} aria-hidden>
                      <Kao face={p.face} />
                      <motion.g initial={reading ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ delay: reading ? 0.25 : 0, type: "spring", stiffness: 400, damping: 16 }} style={{ originX: "70%", originY: "40%" }}>
                        <Fuki kind={p.bubble} />
                        <foreignObject x={150} y={30} width={140} height={80}>
                          <p className={`grid h-full place-items-center text-center leading-tight font-bold ${p.bubble === "shout" ? "font-dela text-[15px]" : "text-[14px]"} ${p.bubble === "think" ? "italic" : ""}`}>{p.text}</p>
                        </foreignObject>
                      </motion.g>
                    </motion.svg>
                  )}
                </AnimatePresence>
                {!shown && <div className="aspect-[320/200] w-full" />}
              </button>
            );
          })}
        </div>

        <div className="border-4 border-[#111] bg-[#f3efe6] p-6 shadow-[8px_8px_0_#111]">
          <p className="font-dela text-[22px]">
            {edit + 1}コマ目（{LABELS[edit]}）
          </p>
          <p className="mt-5 text-[13px] font-bold">表情</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FACES.map((f) => (
              <button key={f.key} onClick={() => set(edit, { face: f.key })} className={`border-2 border-[#111] px-3 py-1.5 text-[13px] font-bold ${cur.face === f.key ? "bg-[#111] text-white" : "bg-white"}`}>
                {f.name}
              </button>
            ))}
          </div>
          <p className="mt-5 text-[13px] font-bold">フキダシ</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {BUBBLES.map((b) => (
              <button key={b.key} onClick={() => set(edit, { bubble: b.key })} className={`border-2 border-[#111] px-3 py-1.5 text-[13px] font-bold ${cur.bubble === b.key ? "bg-[#111] text-white" : "bg-white"}`}>
                {b.name}
              </button>
            ))}
          </div>
          <label className="mt-5 block text-[13px] font-bold" htmlFor="kk-line">
            セリフ（16文字まで）
          </label>
          <input
            id="kk-line"
            value={cur.text}
            maxLength={16}
            onChange={(e) => set(edit, { text: e.target.value })}
            className="mt-2 w-full border-2 border-[#111] bg-white px-3 py-2.5 text-[16px] font-bold outline-none focus:shadow-[4px_4px_0_#e8322b]"
          />
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <motion.button whileTap={{ scale: 0.95 }} onClick={read} className="border-2 border-[#111] bg-[#e8322b] px-6 py-3 font-dela text-[15px] text-white shadow-[4px_4px_0_#111]">
              読む
            </motion.button>
            {TEMPLATES.map((t) => (
              <button key={t.name} onClick={() => (setPanels(t.panels), setReading(0))} className="border-2 border-[#111] bg-white px-3 py-2 text-[12px] font-bold">
                お題「{t.name}」
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
