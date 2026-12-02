"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

// 観測画面の大きさ（px）と、1回のパスで流れる地表の長さ
const W = 480;
const H = 320;
const STRIP = 3200;
const SPEED = 80; // px/秒
const SWATH = 110; // 観測幅（画面上のpx）
const LINE = H * 0.62; // 撮像ラインの位置
const CLOUD_OK = 0.38;
const DATA_RATE = 6; // 撮っているあいだ、1秒で増えるデータ（GB）
const DATA_MAX = 120;

const TARGETS = [
  { name: "港の貨物船", x: 150, y: 520 },
  { name: "新しい橋", x: 340, y: 980 },
  { name: "火山の火口", x: 110, y: 1460 },
  { name: "田んぼの生育", x: 300, y: 1900 },
  { name: "氷河の末端", x: 200, y: 2380 },
  { name: "山火事のあと", x: 380, y: 2860 },
];

/** 決まった値を返す疑似乱数のノイズ（0〜1） */
function makeNoise(seed: number) {
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const value = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = smooth(x - xi);
    const yf = smooth(y - yi);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x: number, y: number) => value(x, y) * 0.55 + value(x * 2.1, y * 2.1) * 0.3 + value(x * 4.3, y * 4.3) * 0.15;
}

/** 地表と雲を、縦に長い1枚の画像として先に描いておく（縦横は半分の解像度） */
function paint() {
  const land = makeNoise(3);
  const cloud = makeNoise(11);
  const w = W / 2;
  const h = STRIP / 2;
  const ground = document.createElement("canvas");
  ground.width = w;
  ground.height = h;
  const sky = document.createElement("canvas");
  sky.width = w;
  sky.height = h;
  const gd = ground.getContext("2d")!.createImageData(w, h);
  const sd = sky.getContext("2d")!.createImageData(w, h);
  const alpha = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const e = land(x / 38, y / 38);
      let r, g, b;
      if (e < 0.42) [r, g, b] = [14 + e * 40, 42 + e * 70, 78 + e * 90];
      else if (e < 0.46) [r, g, b] = [150, 140, 110];
      else if (e < 0.66) [r, g, b] = [52 + e * 40, 88 + e * 50, 48];
      else [r, g, b] = [110 + e * 60, 100 + e * 50, 80 + e * 40];
      gd.data.set([r, g, b, 255], i * 4);
      const c = Math.max(0, (cloud(x / 30, y / 22) - 0.5) * 3.2);
      alpha[i] = Math.min(1, c);
      sd.data.set([240, 244, 250, Math.min(1, c) * 235], i * 4);
    }
  ground.getContext("2d")!.putImageData(gd, 0, 0);
  sky.getContext("2d")!.putImageData(sd, 0, 0);
  return { ground, sky, alpha, w, h };
}

type Shot = { name: string; ok: boolean; why?: string; url?: string };

// 撮影パス：衛星の真下を地表が流れていく。マウスで首を振って、目標が撮像ラインを通る瞬間に押し続ける
export default function Survey() {
  const cv = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);
  const [data, setData] = useState(0);
  const [done, setDone] = useState(false);
  const input = useRef({ aim: W / 2, hold: false });

  useEffect(() => {
    if (run === 0) return;
    const ctx = cv.current!.getContext("2d")!;
    const art = paint();
    let y = -H; // 画面上端が地表のどこにあるか
    let drift = 0; // 雲は横へ流れる
    let gb = 0;
    const passed = new Set<number>();
    let last = performance.now();
    let raf = 0;
    setShots([]);
    setData(0);
    setDone(false);

    const cloudAt = (tx: number, ty: number) => {
      const x = Math.floor((((tx - drift) % W) + W) % W / 2);
      const yy = Math.floor(ty / 2);
      if (yy < 0 || yy >= art.h) return 0;
      return art.alpha[yy * art.w + x];
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      y += SPEED * dt;
      drift += 9 * dt;
      const inp = input.current;
      if (inp.hold && gb < DATA_MAX) gb = Math.min(DATA_MAX, gb + DATA_RATE * dt);
      const recording = inp.hold && gb < DATA_MAX;

      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(art.ground, 0, y / 2, W / 2, H / 2, 0, 0, W, H);
      // 雲は横にずらして2回描き、つなぎ目を隠す
      const dx = ((drift % W) + W) % W;
      ctx.drawImage(art.sky, 0, y / 2, W / 2, H / 2, dx, 0, W, H);
      ctx.drawImage(art.sky, 0, y / 2, W / 2, H / 2, dx - W, 0, W, H);

      // 目標の印
      ctx.font = "bold 11px sans-serif";
      TARGETS.forEach((t, i) => {
        const sy = t.y - y;
        if (sy < -20 || sy > H + 20) return;
        ctx.strokeStyle = passed.has(i) ? "rgba(255,255,255,0.35)" : "#ffcf5a";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(t.x - 9, sy - 9, 18, 18);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fillText(t.name, t.x + 13, sy + 4);
        // 撮像ラインを越えた瞬間に判定する
        if (!passed.has(i) && sy >= LINE) {
          passed.add(i);
          const inSwath = Math.abs(t.x - inp.aim) <= SWATH / 2;
          const cloud = cloudAt(t.x, t.y);
          let shot: Shot;
          if (!recording) shot = { name: t.name, ok: false, why: gb >= DATA_MAX ? "記録容量がいっぱい" : "撮っていなかった" };
          else if (!inSwath) shot = { name: t.name, ok: false, why: "観測幅の外" };
          else if (cloud > CLOUD_OK) shot = { name: t.name, ok: false, why: "雲に隠れていた" };
          else {
            const c = document.createElement("canvas");
            c.width = 96;
            c.height = 72;
            c.getContext("2d")!.drawImage(cv.current!, t.x - 48, sy - 36, 96, 72, 0, 0, 96, 72);
            shot = { name: t.name, ok: true, url: c.toDataURL() };
          }
          setShots((s) => [...s, shot]);
        }
      });

      // 観測幅と撮像ライン
      ctx.fillStyle = recording ? "rgba(127,224,255,0.16)" : "rgba(127,224,255,0.06)";
      ctx.fillRect(inp.aim - SWATH / 2, 0, SWATH, H);
      ctx.strokeStyle = recording ? "#7fe0ff" : "rgba(127,224,255,0.5)";
      ctx.lineWidth = recording ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(inp.aim - SWATH / 2, LINE);
      ctx.lineTo(inp.aim + SWATH / 2, LINE);
      ctx.stroke();
      ctx.strokeStyle = "rgba(127,224,255,0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(inp.aim - SWATH / 2, 0, SWATH, H);
      if (recording) {
        ctx.fillStyle = "#ff5a5a";
        ctx.beginPath();
        ctx.arc(16, 16, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText("REC", 26, 20);
      }

      setData(gb);
      if (y > STRIP - H) {
        setDone(true);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && run > 0 && !done) (e.preventDefault(), (input.current.hold = true));
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") input.current.hold = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [run, done]);

  const aim = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect();
    // 首振りは真下から左右30°まで（画面の端近くまで）
    input.current.aim = Math.max(SWATH / 2, Math.min(W - SWATH / 2, ((e.clientX - r.left) / r.width) * W));
  };

  const ok = shots.filter((s) => s.ok).length;

  return (
    <div>
      <p className="font-mono text-[12px] text-[#7fe0ff]">IMAGING PASS</p>
      <h2 className="mt-2 text-[22px] font-black">上空から、撮る。</h2>
      <p className="mt-2 text-[12px] leading-[1.8] opacity-75">マウス（指）で機体の首を振り、目標（黄色の四角）が撮像ラインを通る瞬間に押し続けて撮ります。雲の下は写りません。撮りっぱなしにすると容量が尽きます。</p>
      <div className="relative mt-4 overflow-hidden rounded-lg border border-white/15 bg-[#0a1a2c]">
        <canvas
          ref={cv}
          width={W}
          height={H}
          className="block w-full touch-none"
          onPointerMove={aim}
          onPointerDown={(e) => {
            aim(e);
            if (run > 0 && !done) input.current.hold = true;
          }}
          onPointerUp={() => (input.current.hold = false)}
          onPointerLeave={() => (input.current.hold = false)}
        />
        {(run === 0 || done) && (
          <div className="absolute inset-0 grid place-items-center bg-[#02040a]/70">
            <div className="text-center">
              {done && (
                <p className="mb-3 text-[15px] font-bold">
                  {ok}/{TARGETS.length} か所を撮影 · データ {Math.round(data)}GB
                </p>
              )}
              <button onClick={() => setRun((n) => n + 1)} className="rounded-full bg-[#7fe0ff] px-6 py-2.5 text-[13px] font-bold text-[#02040a]">
                {done ? "次のパスへ" : "撮影パスを始める"}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3 text-[11px]">
        <span className="opacity-60">記録容量</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: `${(data / DATA_MAX) * 100}%`, background: data >= DATA_MAX ? "#ff5a5a" : "#7fe0ff" }} />
        </div>
        <span className="w-16 text-right font-mono">
          {Math.round(data)}/{DATA_MAX}GB
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        <AnimatePresence>
          {shots.map((s) => (
            <motion.li key={s.name} className="overflow-hidden rounded-md border border-white/10 bg-black/30" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
              {s.ok ? <img src={s.url} alt={s.name} className="aspect-[4/3] w-full object-cover" /> : <div className="grid aspect-[4/3] place-items-center text-[10px] text-[#ff9a9a]">{s.why}</div>}
              <p className="truncate px-1.5 py-1 text-[10px]">
                {s.ok ? "✓ " : "× "}
                {s.name}
              </p>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
