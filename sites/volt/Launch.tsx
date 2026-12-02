"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { voltState } from "./state";

const TOP = 265;
const BEST_KEY = "volt-best-0-100";

// 加速度（km/h/s）。100km/h までは一定で、ちょうど 2.1 秒で届く。その先は最高速度に向かって弱まる
const accelAt = (v: number) => (v < 100 ? 100 / 2.1 : (100 / 2.1) * Math.max(0, 1 - (v - 100) / (TOP - 100)));

/** EV のモーター音。のこぎり波と1オクターブ上の正弦波を、車速で音程とフィルターを上げて鳴らす */
function createMotor() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 6;
  const a = ctx.createOscillator();
  a.type = "sawtooth";
  const b = ctx.createOscillator();
  b.type = "sine";
  const bg = ctx.createGain();
  bg.gain.value = 0.6;
  a.connect(filter);
  b.connect(bg).connect(filter);
  filter.connect(master).connect(ctx.destination);
  a.start();
  b.start();
  return {
    update(speed: number, throttle: boolean, muted: boolean) {
      const t = ctx.currentTime;
      const f = 70 + speed * 5.5;
      a.frequency.setTargetAtTime(f, t, 0.03);
      b.frequency.setTargetAtTime(f * 2.01, t, 0.03);
      filter.frequency.setTargetAtTime(300 + speed * 22, t, 0.05);
      const g = muted ? 0 : throttle ? 0.09 : speed > 1 ? 0.035 : 0;
      master.gain.setTargetAtTime(g, t, 0.08);
    },
    close: () => ctx.close(),
  };
}

export default function Launch() {
  const speedEl = useRef<HTMLSpanElement>(null);
  const gEl = useRef<HTMLSpanElement>(null);
  const needle = useRef<SVGPathElement>(null);
  const battery = useRef<HTMLSpanElement>(null);
  const throttle = useRef(false);
  const run = useRef({ timing: false, t0: 0, batt: 0.82 });
  const motor = useRef<ReturnType<typeof createMotor> | null>(null);
  const muted = useRef(false);
  const [held, setHeld] = useState(false);
  const [result, setResult] = useState<{ t: number; best: boolean } | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [mute, setMute] = useState(false);

  useEffect(() => {
    try {
      const v = localStorage.getItem(BEST_KEY);
      if (v) setBest(parseFloat(v));
    } catch {}
  }, []);

  useEffect(() => {
    const tick = (_t: number, dtMs: number) => {
      const dt = Math.min(dtMs / 1000, 0.05);
      const r = run.current;
      let v = voltState.speed;
      let acc: number;
      if (throttle.current && r.batt > 0.02) {
        acc = accelAt(v);
        r.batt = Math.max(0, r.batt - dt * v * 0.00004);
      } else {
        // アクセルを離すと回生ブレーキ。減速したぶんだけ電池が少し戻る
        acc = v > 0 ? -(22 + v * 0.1) : 0;
        r.batt = Math.min(1, r.batt + dt * v * 0.00003);
      }
      v = Math.max(0, Math.min(TOP, v + acc * dt));
      voltState.speed = v;
      voltState.accel = acc;

      if (r.timing && v >= 100) {
        r.timing = false;
        const t = (performance.now() - r.t0) / 1000;
        setBest((b) => {
          const isBest = b === null || t < b;
          setResult({ t, best: isBest });
          if (isBest) {
            try {
              localStorage.setItem(BEST_KEY, String(t));
            } catch {}
          }
          return isBest ? t : b;
        });
      }

      if (speedEl.current) speedEl.current.textContent = String(Math.round(v)).padStart(3, "0");
      if (gEl.current) gEl.current.textContent = (Math.max(0, acc) / 35.3).toFixed(2);
      if (needle.current) needle.current.style.strokeDashoffset = String(100 - (v / TOP) * 100);
      if (battery.current) battery.current.style.transform = `scaleX(${r.batt})`;
      motor.current?.update(v, throttle.current, muted.current);
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      motor.current?.close();
      motor.current = null;
      voltState.speed = 0;
      voltState.accel = 0;
    };
  }, []);

  const press = () => {
    if (throttle.current) return;
    if (!motor.current) {
      try {
        motor.current = createMotor();
      } catch {}
    }
    throttle.current = true;
    setHeld(true);
    // 止まった状態から踏んだときだけ 0-100 を計る
    if (voltState.speed < 0.5) {
      run.current.timing = true;
      run.current.t0 = performance.now();
      setResult(null);
    }
  };
  const release = () => {
    throttle.current = false;
    setHeld(false);
    run.current.timing = false;
  };

  // スペースキーでも踏める（最初の画面にいるあいだだけ。ほかではページ送りのまま）
  useEffect(() => {
    const onScreen = () => window.scrollY < window.innerHeight * 0.6;
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !onScreen()) return;
      e.preventDefault();
      if (!e.repeat) press();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  return (
    <section className="relative flex h-svh flex-col items-center justify-center text-center">
      <h1
        className="-skew-x-8 font-syne text-[clamp(80px,16vw,300px)] leading-[0.85] font-extrabold tracking-[-0.06em] italic"
        data-title
        data-intro
      >
        VOLT
      </h1>

      <div className="mt-8 flex items-center gap-[3vw] rounded-[32px] border border-white/10 bg-[rgba(3,4,5,0.6)] px-8 py-6 backdrop-blur-md max-md:flex-col max-md:gap-6" data-hero-sub>
        {/* 速度計：円弧の針と、3桁の数字 */}
        <div className="relative size-[210px]">
          <svg viewBox="0 0 100 100" className="absolute inset-0 rotate-[225deg]">
            <path d="M50 8 A42 42 0 1 1 49.99 8" pathLength={133.3} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={3} strokeDasharray="100 200" />
            <path
              ref={needle}
              d="M50 8 A42 42 0 1 1 49.99 8"
              pathLength={133.3}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray="100 200"
              strokeDashoffset={100}
              style={{ filter: "drop-shadow(0 0 6px var(--accent))" }}
            />
          </svg>
          <div className="absolute inset-0 grid place-content-center">
            <span ref={speedEl} className="font-mono text-[64px] leading-none tabular-nums">
              000
            </span>
            <span className="mt-1 font-mono text-[12px] tracking-[0.3em] opacity-60">KM/H</span>
          </div>
        </div>

        {/* アクセル：押しているあいだ加速する */}
        <button
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            press();
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative grid size-[150px] touch-none place-content-center rounded-[28px] border-2 font-jp transition-[transform,box-shadow,background-color] duration-150 select-none ${
            held ? "scale-95 border-(--accent) bg-(--accent) text-black shadow-[0_0_60px_var(--accent)]" : "border-white/30 bg-white/5"
          }`}
          aria-label="長押しでアクセル"
        >
          <span className="text-[13px] font-bold tracking-[0.2em]">{held ? "加速中" : "長押しで"}</span>
          <span className="mt-1 font-grotesk text-[26px] font-bold">ACCEL</span>
          <span className="mt-2 text-[11px] opacity-60">または Space</span>
        </button>

        <div className="flex w-[210px] flex-col gap-4 text-left font-jp">
          <div>
            <p className="text-[11px] tracking-[0.2em] opacity-60">0–100km/h</p>
            <div className="h-[44px]">
              <AnimatePresence mode="wait">
                {result ? (
                  <motion.p key={result.t} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-syne text-[36px] leading-tight text-(--accent) tabular-nums">
                    {result.t.toFixed(2)}
                    <small className="ml-1 font-jp text-[13px]">秒{result.best ? " 自己ベスト" : ""}</small>
                  </motion.p>
                ) : (
                  <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} className="pt-3 text-[13px]">
                    止まった状態から踏むと計測します
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] tracking-[0.2em] opacity-60">加速度</p>
              <p className="font-mono text-[20px] tabular-nums">
                <span ref={gEl}>0.00</span> G
              </p>
            </div>
            <div>
              <p className="text-[11px] tracking-[0.2em] opacity-60">ベスト</p>
              <p className="font-mono text-[20px] tabular-nums">{best ? `${best.toFixed(2)}s` : "—"}</p>
            </div>
          </div>
          <div>
            <p className="mb-1.5 flex justify-between text-[11px] tracking-[0.2em] opacity-60">
              <span>バッテリー</span>
              <span>離すと回生</span>
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <span ref={battery} className="block h-full origin-left bg-(--accent)" style={{ transform: "scaleX(0.82)" }} />
            </div>
          </div>
          <button
            onClick={() => {
              muted.current = !muted.current;
              setMute(muted.current);
            }}
            className="self-start text-[12px] underline underline-offset-4 opacity-60"
          >
            {mute ? "モーター音を出す" : "モーター音を消す"}
          </button>
        </div>
      </div>
    </section>
  );
}
