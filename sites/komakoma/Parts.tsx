import type { CSSProperties, ReactNode } from "react";
import { rng, spiky, tail } from "./art";

// マンガの部品。どれもページ座標（1000 × 1414）の SVG / HTML の中に置く前提

const INK = "#111";

/** トーン（網点・線）の模様。ページの SVG に1度だけ置く */
export function Tones({ id = "kk" }: { id?: string }) {
  return (
    <defs>
      <pattern id={`${id}-dots`} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <circle cx={4} cy={4} r={1.7} fill={INK} />
      </pattern>
      <pattern id={`${id}-dots-l`} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <circle cx={3.5} cy={3.5} r={0.95} fill={INK} />
      </pattern>
      <pattern id={`${id}-dots-d`} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <circle cx={3.5} cy={3.5} r={2.6} fill={INK} />
      </pattern>
      <pattern id={`${id}-vlines`} width={7} height={10} patternUnits="userSpaceOnUse">
        <line x1={3.5} y1={0} x2={3.5} y2={10} stroke={INK} strokeWidth={1.1} />
      </pattern>
      <radialGradient id={`${id}-iris`} cx="50%" cy="70%" r="70%">
        <stop offset="0%" stopColor="#6b6b6b" />
        <stop offset="60%" stopColor="#2a2a2a" />
        <stop offset="100%" stopColor={INK} />
      </radialGradient>
    </defs>
  );
}

/** 縦に並べる描き文字。1文字ずつ少し傾け、白い縁どりをつける */
export function Sfx({
  x,
  y,
  text,
  size,
  rot = 0,
  gap = 0.9,
  seed = 7,
  fill = INK,
  edge = "#fff",
  stroke = 0.16,
  horizontal = false,
}: {
  x: number;
  y: number;
  text: string;
  size: number;
  rot?: number;
  gap?: number;
  seed?: number;
  fill?: string;
  edge?: string;
  stroke?: number;
  horizontal?: boolean;
}) {
  const r = rng(seed);
  const chars = [...text];
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <g data-pop>
        {chars.map((c, i) => {
          // 縦書きでは長音と三点リーダーを90度回す
          const turn = !horizontal && "ー—…〜".includes(c) ? 90 : 0;
          const s = size * (0.9 + r() * 0.25);
          const cx = horizontal ? i * size * gap : (r() - 0.5) * size * 0.18;
          const cy = horizontal ? (r() - 0.5) * size * 0.2 : i * size * gap;
          return (
            <text
              key={i}
              x={0}
              y={0}
              transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(turn + (r() - 0.5) * 18).toFixed(1)})`}
              fontSize={s.toFixed(1)}
              textAnchor="middle"
              dominantBaseline="central"
              fill={fill}
              stroke={edge}
              strokeWidth={(size * stroke).toFixed(1)}
              strokeLinejoin="round"
              paintOrder="stroke"
              style={{ fontFamily: "var(--f-dela), var(--f-jp), sans-serif" }}
            >
              {c}
            </text>
          );
        })}
      </g>
    </g>
  );
}

type BubbleKind = "round" | "shout" | "narr" | "think";

/** フキダシ。形は中の SVG で描き、文字は縦書きの HTML で重ねる */
export function Bubble({
  x,
  y,
  w,
  h,
  kind = "round",
  to,
  size = 24,
  panel,
  seed = 5,
  children,
  className = "",
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  kind?: BubbleKind;
  /** しっぽの先（フキダシの左上からの位置） */
  to?: [number, number];
  size?: number;
  panel: number;
  seed?: number;
  children: ReactNode;
  className?: string;
}) {
  const cx = w / 2;
  const cy = h / 2;
  const rx = w / 2 - 3;
  const ry = h / 2 - 3;
  const style: CSSProperties = { left: x, top: y, width: w, height: h, fontSize: size };
  return (
    <div data-bubble={panel} className={`absolute flex items-center justify-center ${className}`} style={style}>
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
        {kind === "round" && (
          <>
            {to && <polygon points={tail(cx, cy, rx, ry, to[0], to[1])} fill="#fff" stroke={INK} strokeWidth={3} strokeLinejoin="round" />}
            <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" stroke={INK} strokeWidth={3} />
            {to && <polygon points={tail(cx, cy, rx - 3, ry - 3, to[0], to[1], 0.16)} fill="#fff" />}
          </>
        )}
        {kind === "think" && (
          <>
            {to && [0.35, 0.6, 0.82].map((k, i) => (
              <circle key={i} cx={cx + (to[0] - cx) * k} cy={cy + (to[1] - cy) * k} r={9 - i * 2.5} fill="#fff" stroke={INK} strokeWidth={2.5} />
            ))}
            <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" stroke={INK} strokeWidth={3} strokeDasharray="0" />
          </>
        )}
        {kind === "shout" && <polygon points={spiky(cx, cy, rx * 1.08, ry * 1.08, { n: 16, depth: 0.2, seed })} fill="#fff" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />}
        {kind === "narr" && <rect x={1.5} y={1.5} width={w - 3} height={h - 3} fill="#fff" stroke={INK} strokeWidth={3} />}
      </svg>
      <p className="relative font-jp leading-[1.35] font-bold tracking-[0.04em] text-[#111] [writing-mode:vertical-rl]">{children}</p>
    </div>
  );
}

export type Mood = "tired" | "shock" | "sparkle";

/** 主人公の顔と上半身。(x, y) が顔の中心、s が顔の半径 */
export function Hero({ x, y, s, mood, body = true, tie = INK }: { x: number; y: number; s: number; mood: Mood; body?: boolean; tie?: string }) {
  const sw = 4 / s;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinecap="round" strokeLinejoin="round">
      {body && (
        <>
          <rect x={-0.28} y={0.7} width={0.56} height={0.5} fill="#fff" stroke={INK} strokeWidth={sw} />
          <path d="M-1.45 2.6 C-1.35 1.4 -0.8 1.05 0 1.05 C0.8 1.05 1.35 1.4 1.45 2.6 Z" fill={INK} />
          <path d="M-0.3 1.04 L0 1.55 L0.3 1.04 Z" fill="#fff" />
          <path d="M-0.08 1.12 L0.08 1.12 L0.12 1.62 L0 1.76 L-0.12 1.62 Z" fill={tie} stroke="#fff" strokeWidth={sw * 0.7} />
        </>
      )}
      {/* 耳と顔の輪郭 */}
      <ellipse cx={-0.9} cy={0.12} rx={0.14} ry={0.2} fill="#fff" stroke={INK} strokeWidth={sw} />
      <ellipse cx={0.9} cy={0.12} rx={0.14} ry={0.2} fill="#fff" stroke={INK} strokeWidth={sw} />
      <path d="M-0.88 -0.1 C-0.9 0.55 -0.45 1 0 1 C0.45 1 0.9 0.55 0.88 -0.1 C0.8 -0.9 -0.8 -0.9 -0.88 -0.1 Z" fill="#fff" stroke={INK} strokeWidth={sw} />
      {/* 前髪 */}
      <path
        d="M-0.98 0.05 C-1.1 -1.05 -0.35 -1.25 0.1 -1.18 C0.75 -1.12 1.12 -0.7 0.98 0.05 L0.82 -0.32 L0.62 -0.08 L0.5 -0.42 L0.25 -0.14 L0.12 -0.5 L-0.12 -0.18 L-0.3 -0.52 L-0.52 -0.16 L-0.7 -0.46 L-0.82 -0.1 Z"
        fill={INK}
      />
      {mood === "tired" && (
        <g fill="none" stroke={INK} strokeWidth={sw * 1.1}>
          <path d="M-0.55 0.2 Q-0.36 0.27 -0.16 0.2" />
          <path d="M0.16 0.2 Q0.36 0.27 0.55 0.2" />
          <path d="M-0.5 0.34 Q-0.36 0.38 -0.22 0.34" strokeWidth={sw * 0.6} />
          <path d="M0.22 0.34 Q0.36 0.38 0.5 0.34" strokeWidth={sw * 0.6} />
          <path d="M-0.14 0.68 L0.12 0.66" />
          <path d="M1.02 -0.3 q0.08 0.14 0 0.24 q-0.08 -0.1 0 -0.24 Z" fill="#fff" strokeWidth={sw * 0.8} />
        </g>
      )}
      {mood === "shock" && (
        <g stroke={INK} strokeWidth={sw}>
          {Array.from({ length: 11 }, (_, i) => (
            <line key={i} x1={-0.5 + i * 0.1} y1={-0.22} x2={-0.5 + i * 0.1} y2={-0.02 + (i % 2) * 0.05} strokeWidth={sw * 0.6} />
          ))}
          <circle cx={-0.36} cy={0.18} r={0.22} fill="#fff" />
          <circle cx={0.36} cy={0.18} r={0.22} fill="#fff" />
          <circle cx={-0.36} cy={0.2} r={0.045} fill={INK} />
          <circle cx={0.36} cy={0.2} r={0.045} fill={INK} />
          <ellipse cx={0} cy={0.68} rx={0.2} ry={0.24} fill={INK} />
          <path d="M-1.05 -0.35 q0.1 0.18 0 0.3 q-0.1 -0.12 0 -0.3 Z" fill="#fff" strokeWidth={sw * 0.8} />
          <path d="M1.08 0.05 q0.1 0.18 0 0.3 q-0.1 -0.12 0 -0.3 Z" fill="#fff" strokeWidth={sw * 0.8} />
        </g>
      )}
      {mood === "sparkle" && (
        <g stroke={INK} strokeWidth={sw}>
          <ellipse cx={-0.36} cy={0.2} rx={0.19} ry={0.26} fill={INK} />
          <ellipse cx={0.36} cy={0.2} rx={0.19} ry={0.26} fill={INK} />
          {[-0.36, 0.36].map((ex) => (
            <g key={ex} fill="#fff" stroke="none">
              <path d={`M${ex + 0.06} ${0.02} l0.03 0.08 l0.08 0.03 l-0.08 0.03 l-0.03 0.08 l-0.03 -0.08 l-0.08 -0.03 l0.08 -0.03 Z`} />
              <circle cx={ex - 0.07} cy={0.32} r={0.035} />
            </g>
          ))}
          <path d="M-0.26 0.6 Q0 0.92 0.26 0.6 Z" fill={INK} />
          <path d="M-0.62 0.48 l0.14 -0.06 M-0.62 0.56 l0.14 -0.06 M0.48 0.42 l0.14 0.06 M0.48 0.5 l0.14 0.06" strokeWidth={sw * 0.7} />
        </g>
      )}
    </g>
  );
}

/** 背中を向けた乗客のシルエット */
export function Person({ x, y, s, fill = INK, bag = false }: { x: number; y: number; s: number; fill?: string; bag?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <circle cx={0} cy={0} r={0.9} />
      <path d="M-1.5 3 C-1.4 1.5 -0.85 1.05 0 1.05 C0.85 1.05 1.4 1.5 1.5 3 Z" />
      {bag && <rect x={0.9} y={1.4} width={0.5} height={1.2} rx={0.1} />}
    </g>
  );
}
