"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const C = 200;
const R = 150;
const BERRIES = 8;
const TAU = Math.PI * 2;

const norm = (a: number) => ((a % TAU) + TAU) % TAU;
const pt = (a: number, r: number) => [C + Math.cos(a) * r, C + Math.sin(a) * r].map((v) => Math.round(v * 100) / 100);

/** 中心から a0 → a1 の扇形 */
function sector(a0: number, a1: number) {
  const [x0, y0] = pt(a0, R);
  const [x1, y1] = pt(a1, R);
  const large = norm(a1 - a0) > Math.PI ? 1 : 0;
  return `M${C} ${C} L${x0} ${y0} A${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`;
}

// ケーキを人数ぶん均等に切る。ナイフはかならず中心を通る。中心から引きはじめると、半分だけ切れる
export default function Knife() {
  const [guests, setGuests] = useState(6);
  // 1回のナイフで入る切れ目（中心から縁への線）。半分だけ切ると1本、通して切ると2本
  const [cuts, setCuts] = useState<number[][]>([]);
  const rays = cuts.flat();
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 400, y: ((e.clientY - r.top) / r.height) * 400 };
  };

  const cut = () => {
    if (!drag) return;
    const { x0, y0, x1, y1 } = drag;
    setDrag(null);
    if (Math.hypot(x1 - x0, y1 - y0) < 40) return;
    const fromCenter = Math.hypot(x0 - C, y0 - C) < 36;
    const next = fromCenter ? [norm(Math.atan2(y1 - C, x1 - C))] : [norm(Math.atan2(y1 - y0, x1 - x0)), norm(Math.atan2(y1 - y0, x1 - x0) + Math.PI)];
    setCuts((c) => [...c, next]);
  };

  const sorted = [...rays].sort((a, b) => a - b);
  const pieces = sorted.length < 2 ? [] : sorted.map((a, i) => ({ a0: a, a1: i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + TAU }));
  const ideal = TAU / guests;
  const err = pieces.length ? Math.max(...pieces.map((p) => Math.abs(p.a1 - p.a0 - ideal) / ideal)) : 0;
  // いちごは縁にぐるりと等間隔。ひと切れごとに何個乗っているか数える
  const berryAngles = Array.from({ length: BERRIES }, (_, i) => (i / BERRIES) * TAU + 0.2);
  const berriesIn = (p: { a0: number; a1: number }) => berryAngles.filter((b) => norm(b - p.a0) < p.a1 - p.a0).length;
  const noBerry = pieces.some((p) => berriesIn(p) === 0);

  const verdict =
    pieces.length === 0
      ? null
      : pieces.length < guests
        ? { t: `あと${guests - pieces.length}切れ`, b: "まだ人数に足りません。" }
        : pieces.length > guests
          ? { t: "切りすぎました", b: `${pieces.length}切れになっています。やり直すか、ひとつ多めに食べてください。` }
          : err < 0.04
            ? { t: "パティシエ級", b: `いちばん大きいひと切れとの差は ${Math.round(err * 100)}%。誰からも文句は出ません。` }
            : err < 0.1
              ? { t: "上出来です", b: `誤差 ${Math.round(err * 100)}%。じゃんけんで選ぶ順番を決めましょう。` }
              : err < 0.2
                ? { t: "少し争いが起きそう", b: `誤差 ${Math.round(err * 100)}%。大きいひと切れは、主役へ。` }
                : { t: "取り合いになります", b: `誤差 ${Math.round(err * 100)}%。店頭では、ご希望の数に切り分けてお渡しします。` };

  return (
    <section className="px-[7vw] py-[12vh]" data-knife>
      <div className="grid items-center gap-10 rounded-[28px] border border-[#4a2a26]/8 bg-white/70 p-[clamp(22px,3.4vw,44px)] backdrop-blur-[12px] lg:grid-cols-[minmax(0,420px)_1fr]">
        <svg
          ref={svg}
          viewBox="0 0 400 400"
          className="w-full cursor-crosshair touch-none select-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = local(e);
            setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
          }}
          onPointerMove={(e) => {
            if (!drag) return;
            const p = local(e);
            setDrag({ ...drag, x1: p.x, y1: p.y });
          }}
          onPointerUp={cut}
          role="img"
          aria-label="上から見たケーキ。ドラッグで切れる"
        >
          <circle cx={C} cy={C} r={R + 22} fill="#f3e6d6" />
          <circle cx={C} cy={C} r={R + 4} fill="#e9d2b5" />
          <circle cx={C} cy={C} r={R} fill="#fffaf0" />
          {pieces.map((p, i) => (
            <path key={i} d={sector(p.a0, p.a1)} fill={i % 2 ? "#fff3e2" : "#fffaf0"} />
          ))}
          {/* 絞ったクリームといちご */}
          {berryAngles.map((a, i) => {
            const [x, y] = pt(a, R - 26);
            const [cx, cy] = pt(a + Math.PI / BERRIES, R - 22);
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={11} fill="#ffffff" stroke="#f0e2cc" />
                <path d={`M${x} ${y - 13} C ${x + 13} ${y - 8}, ${x + 9} ${y + 12}, ${x} ${y + 14} C ${x - 9} ${y + 12}, ${x - 13} ${y - 8}, ${x} ${y - 13} Z`} fill="#e0485e" />
                <path d={`M${x - 6} ${y - 12} L${x} ${y - 17} L${x + 6} ${y - 12}`} stroke="#5a8a3a" strokeWidth={3} fill="none" />
              </g>
            );
          })}
          <circle cx={C} cy={C} r={5} fill="#c9485b" opacity={0.35} />
          {rays.map((a, i) => {
            const [x, y] = pt(a, R);
            return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="#4a2a26" strokeWidth={2.5} strokeLinecap="round" />;
          })}
          {pieces.length > 1 &&
            pieces.map((p, i) => {
              const [x, y] = pt((p.a0 + p.a1) / 2, R * 0.55);
              return (
                <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={700} fill="#4a2a26">
                  {Math.round(((p.a1 - p.a0) / TAU) * 100)}%
                </text>
              );
            })}
          {drag && <line x1={drag.x0} y1={drag.y0} x2={drag.x1} y2={drag.y1} stroke="#9aa3ae" strokeWidth={4} strokeDasharray="10 6" strokeLinecap="round" />}
        </svg>

        <div>
          <p className="font-serif text-[16px] tracking-[0.04em] text-[#c9485b] italic">Cut it fair</p>
          <h2 className="mt-3 font-mincho text-[clamp(28px,3.6vw,48px)] leading-[1.45] font-semibold">みんなで、同じ大きさに。</h2>
          <p className="mt-4 max-w-[480px] leading-[1.9] text-[#4a2a26]/75">
            ケーキの上をドラッグすると、ナイフが入ります。ナイフはかならず中心を通ります。中心から引きはじめると、半分だけ切れます（3人や5人のときに）。
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="mr-2 text-[14px]">人数</span>
            {[3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                onClick={() => {
                  setGuests(n);
                  setCuts([]);
                }}
                className={`size-10 rounded-full border text-[14px] ${guests === n ? "border-[#4a2a26] bg-[#4a2a26] text-white" : "border-[#4a2a26]/15"}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-6 min-h-[7em]">
            <AnimatePresence mode="wait">
              {verdict ? (
                <motion.div key={verdict.t + pieces.length} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <p className="font-mincho text-[clamp(24px,2.6vw,32px)] font-semibold text-[#c9485b]">{verdict.t}</p>
                  <p className="mt-2 leading-[1.8]">{verdict.b}</p>
                  {pieces.length === guests && noBerry && <p className="mt-1 text-[13px] text-[#4a2a26]/60">※ いちごが乗っていないひと切れがあります。</p>}
                </motion.div>
              ) : (
                <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} className="leading-[1.8]">
                  まず1本、ナイフを入れてみてください。
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => setCuts((c) => c.slice(0, -1))} disabled={!cuts.length} className="rounded-full border border-[#4a2a26]/20 px-4 py-2 text-[13px] disabled:opacity-30">
              ひとつ戻す
            </button>
            <button onClick={() => setCuts([])} className="rounded-full border border-[#4a2a26]/20 px-4 py-2 text-[13px]">
              新しいケーキ
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
