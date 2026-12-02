"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

// コンテナの床を 10×5 マスに分ける。荷物の面積の合計がちょうど50マスなので、うまく詰めれば満載になる
const GW = 10;
const GH = 5;
const TRIP_CO2 = 180;

const PIECES = [
  { id: "a", name: "家電", w: 3, h: 2, color: "#ff8a1f" },
  { id: "b", name: "家具", w: 4, h: 2, color: "#2bb3c0" },
  { id: "c", name: "食品", w: 2, h: 2, color: "#e9c46a" },
  { id: "d", name: "タイヤ", w: 2, h: 2, color: "#8d99ae" },
  { id: "e", name: "鋼材", w: 5, h: 1, color: "#adb5bd" },
  { id: "f", name: "衣料", w: 2, h: 1, color: "#f28482" },
  { id: "g", name: "書籍", w: 1, h: 2, color: "#84a59d" },
  { id: "h", name: "精密機器", w: 3, h: 1, color: "#b388eb" },
  { id: "i", name: "飲料", w: 2, h: 3, color: "#90be6d" },
  { id: "j", name: "雑貨", w: 1, h: 1, color: "#f6bd60" },
  { id: "k", name: "木材", w: 3, h: 3, color: "#c08552" },
];

type Placed = { pid: string; x: number; y: number; w: number; h: number };

// 積み込み：荷物を選んで床をクリックすると置ける。すき間なく詰めるほど、荷物1個あたりの CO2 が減る
export default function Packer() {
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [sel, setSel] = useState<string | null>("a");
  const [rot, setRot] = useState(false);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);

  const piece = PIECES.find((p) => p.id === sel);
  const size = piece ? (rot ? { w: piece.h, h: piece.w } : { w: piece.w, h: piece.h }) : null;

  const grid: (string | null)[][] = Array.from({ length: GH }, () => Array(GW).fill(null));
  placed.forEach((p) => {
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) grid[y][x] = p.pid;
  });

  const fits = (x: number, y: number) => {
    if (!size || x + size.w > GW || y + size.h > GH) return false;
    for (let yy = y; yy < y + size.h; yy++) for (let xx = x; xx < x + size.w; xx++) if (grid[yy][xx]) return false;
    return true;
  };

  const place = (x: number, y: number) => {
    const hit = grid[y][x];
    if (hit) {
      // 置いた荷物をクリックすると、取り出してまた選べる
      setPlaced((ps) => ps.filter((p) => p.pid !== hit));
      setSel(hit);
      return;
    }
    if (!piece || !size || !fits(x, y)) return;
    setPlaced((ps) => [...ps, { pid: piece.id, x, y, ...size }]);
    const next = PIECES.find((p) => p.id !== piece.id && !placed.some((q) => q.pid === p.id));
    setSel(next?.id ?? null);
    setRot(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "r" && e.key !== "R") return;
      const el = document.querySelector("[data-packer]")?.getBoundingClientRect();
      if (!el || el.bottom < 0 || el.top > innerHeight) return;
      setRot((r) => !r);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filled = placed.reduce((s, p) => s + p.w * p.h, 0);
  const rate = filled / (GW * GH);
  const co2 = placed.length ? TRIP_CO2 / placed.length : 0;

  return (
    <section className="px-[7vw] py-[12vh]" data-packer>
      <div className="rounded-[20px] border border-white/10 bg-[#0e1621]/85 p-[clamp(18px,3vw,40px)] backdrop-blur-[10px]">
        <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#ff8a1f]">LOAD PLANNER</p>
        <h2 className="mt-2 text-[clamp(26px,3.2vw,42px)] leading-[1.35] font-bold">すき間なく積むのも、物流の仕事。</h2>
        <p className="mt-2 max-w-[640px] text-[14px] leading-[1.8] opacity-70">
          下の荷物を選んで、コンテナの床（上から見た図）をクリックすると置けます。R キーかボタンで90°回転。置いた荷物をクリックすると取り出せます。
        </p>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_260px]">
          <div>
            <div className="relative rounded-md border-4 border-[#3a4a5c] bg-[#1b2735]">
              <div className="grid" style={{ gridTemplateColumns: `repeat(${GW}, 1fr)` }} onPointerLeave={() => setHover(null)}>
                {grid.map((row, y) =>
                  row.map((cell, x) => {
                    const inPrev = hover && size && x >= hover.x && x < hover.x + size.w && y >= hover.y && y < hover.y + size.h;
                    const ok = hover ? fits(hover.x, hover.y) : false;
                    const p = cell ? PIECES.find((q) => q.id === cell)! : null;
                    return (
                      <button
                        key={`${x}-${y}`}
                        onPointerEnter={() => setHover({ x, y })}
                        onClick={() => place(x, y)}
                        className="aspect-square border border-white/5"
                        style={{ background: p ? p.color : inPrev ? (ok ? "rgba(43,179,192,0.45)" : "rgba(255,80,80,0.35)") : "transparent" }}
                        aria-label={p ? `${p.name}（クリックで取り出す）` : `${x + 1}列${y + 1}行`}
                      />
                    );
                  })
                )}
              </div>
              {/* 置いた荷物の名前 */}
              {placed.map((p) => {
                const def = PIECES.find((q) => q.id === p.pid)!;
                return (
                  <motion.span
                    key={p.pid}
                    className="pointer-events-none absolute grid place-items-center text-[11px] font-bold text-[#0e1621]"
                    style={{ left: `${(p.x / GW) * 100}%`, top: `${(p.y / GH) * 100}%`, width: `${(p.w / GW) * 100}%`, height: `${(p.h / GH) * 100}%` }}
                    initial={{ scale: 1.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                  >
                    {def.name}
                  </motion.span>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {PIECES.map((p) => {
                const used = placed.some((q) => q.pid === p.id);
                return (
                  <button
                    key={p.id}
                    disabled={used}
                    onClick={() => {
                      setSel(p.id);
                      setRot(false);
                    }}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12px] disabled:opacity-25 ${sel === p.id ? "border-white" : "border-white/15"}`}
                  >
                    <span className="grid gap-px" style={{ gridTemplateColumns: `repeat(${p.w}, 7px)` }}>
                      {Array.from({ length: p.w * p.h }, (_, i) => (
                        <i key={i} className="size-[7px]" style={{ background: p.color }} />
                      ))}
                    </span>
                    {p.name}
                  </button>
                );
              })}
              <button onClick={() => setRot((r) => !r)} className="rounded-lg border border-[#ff8a1f] px-3 py-1.5 text-[12px] text-[#ff8a1f]">
                ↻ 回転{rot ? "中" : ""}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div>
              <p className="text-[12px] opacity-60">積載率</p>
              <p className="font-grotesk text-[56px] leading-none font-bold tabular-nums" style={{ color: rate >= 0.9 ? "#2bb3c0" : "#ff8a1f" }}>
                {Math.round(rate * 100)}
                <small className="text-[20px]">%</small>
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full rounded-full bg-[#ff8a1f]" animate={{ width: `${rate * 100}%` }} />
              </div>
            </div>
            <div>
              <p className="text-[12px] opacity-60">荷物1個あたりの CO2（1便 {TRIP_CO2}kg）</p>
              <p className="font-grotesk text-[28px] font-bold tabular-nums">{placed.length ? `${co2.toFixed(1)} kg` : "—"}</p>
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={rate >= 1 ? "full" : rate >= 0.9 ? "good" : "go"} className="text-[14px] leading-[1.8]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {rate >= 1
                  ? "満載！ すき間ゼロです。湊の配車AIと同じ答えです。"
                  : rate >= 0.9
                    ? "90%を超えました。ここまで詰めれば、トラックを1台減らせます。"
                    : "すき間が残っています。回転を使うと、もっと詰められます。"}
              </motion.p>
            </AnimatePresence>
            <button onClick={() => (setPlaced([]), setSel("a"), setRot(false))} className="self-start rounded-full border border-white/20 px-4 py-2 text-[13px]">
              荷を全部おろす
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
