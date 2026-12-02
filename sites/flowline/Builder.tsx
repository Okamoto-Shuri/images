"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

type Kind = "src" | "fx" | "dst";
type NodeDef = { id: string; kind: Kind; name: string; sub: string; x: number; y: number };

const W = 900;
const H = 440;
const NW = 170;
const NH = 58;

const NODES: NodeDef[] = [
  { id: "ec", kind: "src", name: "ECサイト", sub: "注文", x: 20, y: 40 },
  { id: "crm", kind: "src", name: "顧客管理", sub: "顧客・住所", x: 20, y: 190 },
  { id: "ads", kind: "src", name: "広告", sub: "クリック", x: 20, y: 340 },
  { id: "join", kind: "fx", name: "結合", sub: "JOIN", x: 365, y: 40 },
  { id: "mask", kind: "fx", name: "個人情報マスク", sub: "MASK", x: 365, y: 190 },
  { id: "agg", kind: "fx", name: "集計", sub: "GROUP BY", x: 365, y: 340 },
  { id: "dash", kind: "dst", name: "ダッシュボード", sub: "経営会議", x: 710, y: 40 },
  { id: "slack", kind: "dst", name: "チャット通知", sub: "#sales", x: 710, y: 190 },
  { id: "dwh", kind: "dst", name: "データ基盤", sub: "分析用", x: 710, y: 340 },
];
const byId = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<string, NodeDef>;
const COL: Record<Kind, number> = { src: 0, fx: 1, dst: 2 };
const COLOR: Record<Kind, string> = { src: "#4f7cff", fx: "#a88bff", dst: "#37e6c8" };

type Edge = { from: string; to: string };

const outPort = (n: NodeDef) => [n.x + NW, n.y + NH / 2];
const inPort = (n: NodeDef) => [n.x, n.y + NH / 2];
const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const dx = Math.max(60, (x2 - x1) * 0.5);
  return `M${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
};

/** ある節点まで流れてくる、上流の入力元と変換の集合 */
function upstream(id: string, edges: Edge[], seen = new Set<string>()): Set<string> {
  for (const e of edges) {
    if (e.to === id && !seen.has(e.from)) {
      seen.add(e.from);
      upstream(e.from, edges, seen);
    }
  }
  return seen;
}

// 出力先ごとの結果。上流に何がつながっているかで変わる
function result(dst: string, up: Set<string>) {
  const src = ["ec", "crm", "ads"].filter((s) => up.has(s));
  if (!src.length) return null;
  const warn = up.has("crm") && !up.has("mask") && dst !== "dwh" ? "顧客の氏名と住所が、マスクされないまま流れています。" : null;
  let body = "";
  if (dst === "dash") {
    if (up.has("agg") && up.has("ec")) body = up.has("ads") && up.has("join") ? "今日の売上 ¥1,284,000（広告経由 32%）" : "今日の売上 ¥1,284,000";
    else body = `生のデータが ${src.length * 1200} 行。集計しないと、グラフになりません。`;
  } else if (dst === "slack") {
    body = up.has("ec") ? (up.has("crm") && up.has("join") ? (up.has("mask") ? "🛒 新規注文：東京都の方（常連さま）" : "🛒 新規注文：山田太郎様（東京都港区…）") : "🛒 新規注文が入りました") : "📣 通知するできごとがありません（注文の入力元をつなぐと届きます）";
  } else {
    body = `${src.map((s) => byId[s].name).join("・")}のデータを、毎時同期しています。`;
  }
  return { body, warn };
}

// 連携を組み立てる：左の入力元から、変換を通して、右の出力先へ。ポートからポートへドラッグして線をつなぐ
export default function Builder() {
  const [edges, setEdges] = useState<Edge[]>([
    { from: "ec", to: "agg" },
    { from: "agg", to: "dash" },
  ]);
  const [drag, setDrag] = useState<{ from: string; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const local = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const drop = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = local(e);
    setDrag(null);
    // 落とした位置にある入力ポート（またはノード本体）を探す
    const target = NODES.find((n) => p.x >= n.x - 20 && p.x <= n.x + NW && p.y >= n.y - 10 && p.y <= n.y + NH + 10);
    if (!target) return;
    const from = byId[drag.from];
    if (COL[target.kind] <= COL[from.kind]) return;
    if (edges.some((x) => x.from === from.id && x.to === target.id)) return;
    setEdges((es) => [...es, { from: from.id, to: target.id }]);
  };

  // データが流れている線：入力元から出る線と、上流に入力元がある変換から出る線
  const live = (id: string) => byId[id].kind === "src" || [...upstream(id, edges)].some((u) => byId[u].kind === "src");

  const results = NODES.filter((n) => n.kind === "dst").map((d) => ({ d, r: result(d.id, upstream(d.id, edges)) }));

  return (
    <section className="px-[7vw] py-[12vh]" data-builder>
      <div className="rounded-[20px] border border-white/10 bg-[#070b14]/85 p-[clamp(18px,3vw,36px)] backdrop-blur-[12px]">
        <p className="font-mono text-[13px] text-[#37e6c8]">{"// PIPELINE BUILDER"}</p>
        <h2 className="mt-3 text-[clamp(26px,3.4vw,44px)] leading-[1.35] font-bold">線をつないで、データを流す。</h2>
        <p className="mt-2 max-w-[640px] text-[14px] leading-[1.8] opacity-70">ノードの右の丸（●）から、右の列のノードへドラッグすると線がつながります。線をクリックすると外れます。個人情報の扱いにも気をつけて。</p>

        <div className="mt-6 overflow-x-auto">
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            className="min-w-[640px] touch-none select-none"
            onPointerMove={(e) => drag && setDrag({ ...drag, ...local(e) })}
            onPointerUp={drop}
            role="img"
            aria-label="データの流れを組み立てるエディタ"
          >
            {edges.map((e, i) => {
              const [x1, y1] = outPort(byId[e.from]);
              const [x2, y2] = inPort(byId[e.to]);
              const d = curve(x1, y1, x2, y2);
              const on = live(e.from);
              return (
                <g key={`${e.from}-${e.to}`} className="cursor-pointer" onClick={() => setEdges((es) => es.filter((_, j) => j !== i))}>
                  <path d={d} stroke="transparent" strokeWidth={16} fill="none" />
                  <path d={d} stroke={on ? COLOR[byId[e.from].kind] : "#ffffff"} strokeOpacity={on ? 0.7 : 0.2} strokeWidth={2.5} fill="none" />
                  {on &&
                    [0, 1, 2].map((k) => (
                      <circle key={k} r={3.5} fill="#ffffff">
                        <animateMotion dur="1.6s" begin={`${k * 0.53}s`} repeatCount="indefinite" path={d} />
                      </circle>
                    ))}
                </g>
              );
            })}
            {drag && (() => {
              const [x1, y1] = outPort(byId[drag.from]);
              return <path d={curve(x1, y1, drag.x, drag.y)} stroke="#ffffff" strokeDasharray="6 6" strokeWidth={2} fill="none" pointerEvents="none" />;
            })()}
            {NODES.map((n) => {
              const [ox, oy] = outPort(n);
              const [ix, iy] = inPort(n);
              return (
                <g key={n.id}>
                  <rect x={n.x} y={n.y} width={NW} height={NH} rx={12} fill="#0e1628" stroke={COLOR[n.kind]} strokeOpacity={0.6} />
                  <text x={n.x + 16} y={n.y + 25} fill="#ffffff" fontSize={15} fontWeight={700}>
                    {n.name}
                  </text>
                  <text x={n.x + 16} y={n.y + 44} fill="#ffffff" fillOpacity={0.5} fontSize={11} fontFamily="monospace">
                    {n.sub}
                  </text>
                  {n.kind !== "src" && <circle cx={ix} cy={iy} r={6} fill="#070b14" stroke={COLOR[n.kind]} strokeWidth={2} />}
                  {n.kind !== "dst" && (
                    <circle
                      cx={ox}
                      cy={oy}
                      r={9}
                      fill={COLOR[n.kind]}
                      className="cursor-crosshair"
                      onPointerDown={(e) => {
                        e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId);
                        setDrag({ from: n.id, x: ox, y: oy });
                      }}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {results.map(({ d, r }) => (
            <div key={d.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="font-mono text-[12px] text-[#37e6c8]">→ {d.name}</p>
              <AnimatePresence mode="wait">
                <motion.div key={r ? r.body + r.warn : "none"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <p className={`mt-2 text-[14px] leading-[1.7] ${r ? "" : "opacity-40"}`}>{r ? r.body : "まだ何も届いていません"}</p>
                  {r?.warn && <p className="mt-2 rounded-md bg-[#ff5d6c]/15 px-2 py-1 text-[12px] text-[#ff9aa4]">⚠ {r.warn}</p>}
                </motion.div>
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
