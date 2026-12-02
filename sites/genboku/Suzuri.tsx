"use client";

import { useEffect, useRef, useState } from "react";
import { dropInk, TINTS } from "./state";

const W = 600;
const H = 800;

// 硯の「陸」（墨を磨る平らなところ）の中心と半径。SVG の座標（viewBox 0 0 200 320）
const LAND = { x: 100, y: 190, r: 70 };

/** 色コードを線形に混ぜる */
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",")})`;
}

// 硯で墨を磨ってから、半紙に筆で書く。くるくる回すほど墨が濃くなり、濃い墨ほど線が黒く、にじみが少ない
export default function Suzuri({ tint }: { tint: number }) {
  const t = TINTS[tint];
  const [rounds, setRounds] = useState(0);
  const [stick, setStick] = useState<{ x: number; y: number } | null>(null);
  const [guide, setGuide] = useState(true);
  const [sealed, setSealed] = useState(false);
  const grind = useRef({ last: null as number | null, acc: 0 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const brush = useRef({ down: false, x: 0, y: 0, w: 10, ink: 1, t: 0 });
  const [ink, setInk] = useState(1);

  // 濃さ 0〜1。12周ほどでほぼ濃墨になる
  const density = 1 - Math.exp(-rounds / 12);
  const color = mix(t.light, t.deep, Math.min(1, 0.15 + density));

  useEffect(() => {
    const c = canvas.current!;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f7f3ea";
    g.fillRect(0, 0, W, H);
  }, []);

  // ポインタの位置を、陸の中心から見た角度にする。角度の差を足し続け、1周（2π）で1回と数える
  const onGrind = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 200;
    const y = ((e.clientY - r.top) / r.height) * 320;
    setStick({ x, y });
    if (!(e.buttons & 1)) {
      grind.current.last = null;
      return;
    }
    const d = Math.hypot(x - LAND.x, y - LAND.y);
    if (d > LAND.r || d < 8) return;
    const a = Math.atan2(y - LAND.y, x - LAND.x);
    const g = grind.current;
    if (g.last !== null) {
      let da = a - g.last;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      g.acc += Math.abs(da);
      if (g.acc > Math.PI * 2) {
        g.acc -= Math.PI * 2;
        setRounds((n) => n + 1);
      }
    }
    g.last = a;
  };

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  // 筆：ゆっくり引くほど太く、速いほど細い。墨が減ると線がかすれる
  const onDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const b = brush.current;
    if (!b.down) return;
    const p = pos(e);
    const now = performance.now();
    const dist = Math.hypot(p.x - b.x, p.y - b.y);
    if (dist < 1.5) return;
    const speed = dist / Math.max(1, now - b.t);
    const target = Math.max(5, 30 - speed * 10);
    const w = b.w + (target - b.w) * 0.35;
    const g = canvas.current!.getContext("2d")!;
    g.lineCap = "round";
    g.strokeStyle = color;
    // 淡い墨ほど紙ににじむ
    g.shadowColor = color;
    g.shadowBlur = (1 - density) * 10;
    const steps = Math.ceil(dist / 2);
    for (let i = 0; i < steps; i++) {
      const k0 = i / steps;
      const k1 = (i + 1) / steps;
      const x0 = b.x + (p.x - b.x) * k0;
      const y0 = b.y + (p.y - b.y) * k0;
      const x1 = b.x + (p.x - b.x) * k1;
      const y1 = b.y + (p.y - b.y) * k1;
      const ww = b.w + (w - b.w) * k1;
      if (b.ink > 0.35) {
        g.globalAlpha = 0.9;
        g.lineWidth = ww;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      } else {
        // かすれ：筆の毛1本ずつを細い線として描き、墨の残りに応じて間引く
        const nx = -(y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1);
        const ny = (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1);
        g.lineWidth = 1.4;
        for (let h = -1; h <= 1; h += 0.15) {
          if (Math.random() > b.ink * 2.4) continue;
          g.globalAlpha = 0.8;
          g.beginPath();
          g.moveTo(x0 + nx * h * ww * 0.5, y0 + ny * h * ww * 0.5);
          g.lineTo(x1 + nx * h * ww * 0.5, y1 + ny * h * ww * 0.5);
          g.stroke();
        }
      }
    }
    g.globalAlpha = 1;
    b.ink = Math.max(0, b.ink - dist * w * 0.000025);
    Object.assign(b, { x: p.x, y: p.y, w, t: now });
  };

  const dip = () => {
    brush.current.ink = 1;
    setInk(1);
  };

  const clear = () => {
    const g = canvas.current!.getContext("2d")!;
    g.fillStyle = "#f7f3ea";
    g.fillRect(0, 0, W, H);
    setSealed(false);
    dip();
  };

  const seal = () => {
    const g = canvas.current!.getContext("2d")!;
    g.save();
    g.translate(W - 110, H - 130);
    g.rotate(-0.04);
    g.fillStyle = "#b83a2b";
    g.globalAlpha = 0.92;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#f7f3ea";
    g.font = "bold 26px serif";
    g.textAlign = "center";
    g.fillText("玄", 32, 29);
    g.fillText("墨", 32, 57);
    g.restore();
    setSealed(true);
    dropInk({ x: 0.8, y: 0.7, size: 1, shu: true });
  };

  return (
    <section className="px-[6vw] py-[16vh]" data-suzuri>
      <div className="border border-[#1c1a17]/15 bg-[#f3efe6]/90 p-[clamp(20px,4vw,48px)] backdrop-blur-[6px]">
        <p className="font-mincho text-[13px] tracking-[0.4em] text-[#b83a2b]">磨って、書く</p>
        <h2 className="mt-4 font-mincho text-[clamp(30px,4vw,56px)] leading-[1.5] font-semibold">十分間の研修を、一分で。</h2>
        <p className="mt-4 max-w-[620px] leading-[2] opacity-75">
          硯の上を押したまま、くるくると円を描いて墨を磨ってください。回すほど墨は濃くなります。磨れたら、右の半紙に筆で。ゆっくり引けば太く、速く払えば細く。墨が切れると、線がかすれます。
        </p>

        <div className="mt-12 grid items-start gap-8 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-5">
            <svg
              viewBox="0 0 200 320"
              className="w-[min(280px,70vw)] cursor-none touch-none select-none"
              onPointerMove={onGrind}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onGrind(e);
              }}
              onPointerUp={() => (grind.current.last = null)}
              onPointerLeave={() => setStick(null)}
              role="img"
              aria-label="硯。押したまま円を描くと墨が磨れる"
            >
              <rect x="8" y="8" width="184" height="304" rx="26" fill="#2b2926" />
              <rect x="18" y="18" width="164" height="284" rx="20" fill="#1c1b19" />
              {/* 海：磨った墨がたまる */}
              <path d="M30 34 H170 Q170 92 100 96 Q30 92 30 34 Z" fill="#0d1216" />
              <path d="M34 38 H166 Q164 86 100 90 Q36 86 34 38 Z" fill={color} opacity={0.2 + density * 0.8} />
              {/* 陸 */}
              <circle cx={LAND.x} cy={LAND.y} r={LAND.r} fill="#23211e" />
              <circle cx={LAND.x} cy={LAND.y} r={LAND.r} fill={color} opacity={Math.min(0.9, density * 0.7)} />
              <circle cx={LAND.x} cy={LAND.y} r={LAND.r - 20} fill="none" stroke="#f3efe6" strokeOpacity="0.07" strokeDasharray="3 6" />
            {/* 濡れた墨のつや。濃く磨れるほど光る */}
            <ellipse cx={82} cy={165} rx={34} ry={14} fill="#fff" opacity={density * 0.14} transform="rotate(-25 82 165)" />
              {stick && (
                <g transform={`translate(${stick.x} ${stick.y}) rotate(-20)`} pointerEvents="none">
                  <rect x="-11" y="-46" width="22" height="52" rx="3" fill="#141312" stroke="#8a7a55" strokeWidth="1" />
                  <rect x="-8" y="-40" width="16" height="22" fill="#b89a52" opacity="0.8" />
                </g>
              )}
            </svg>
            <div className="w-full max-w-[280px]">
              <p className="flex justify-between text-[12px] tracking-[0.2em]">
                <span>墨の濃さ</span>
                <span className="font-mincho text-[16px]">
                  {density < 0.25 ? "淡墨" : density < 0.6 ? "中墨" : density < 0.9 ? "濃墨" : "焦墨"}（{rounds}周）
                </span>
              </p>
              <div className="mt-2 h-1.5 bg-[#1c1a17]/10">
                <div className="h-full" style={{ width: `${density * 100}%`, background: color }} />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="relative mx-auto w-full max-w-[480px] shadow-[0_20px_50px_rgba(28,26,23,0.18)]">
              <canvas
                ref={canvas}
                width={W}
                height={H}
                className="block aspect-[3/4] w-full cursor-crosshair touch-none bg-[#f7f3ea]"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const p = pos(e);
                  Object.assign(brush.current, { down: true, x: p.x, y: p.y, w: 14, t: performance.now() });
                }}
                onPointerMove={onDraw}
                onPointerUp={() => {
                  brush.current.down = false;
                  setInk(brush.current.ink);
                }}
                aria-label="半紙。ドラッグで筆書きできる"
              />
              {guide && <span className="pointer-events-none absolute inset-0 grid place-items-center font-mincho text-[min(300px,55vw)] leading-none text-[#1c1a17]/[0.06]">永</span>}
            </div>
            <div className="mx-auto flex w-full max-w-[480px] flex-wrap items-center gap-2 text-[13px]">
              <button onClick={dip} className="border border-[#1c1a17] px-4 py-2">
                筆に墨をつける（残り {Math.round(ink * 100)}%）
              </button>
              <button onClick={seal} disabled={sealed} className="bg-[#b83a2b] px-4 py-2 text-[#f7f3ea] disabled:opacity-40">
                落款を押す
              </button>
              <button onClick={clear} className="px-3 py-2 underline underline-offset-4">
                書き直す
              </button>
              <label className="ml-auto flex items-center gap-2">
                <input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} />
                お手本「永」
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
