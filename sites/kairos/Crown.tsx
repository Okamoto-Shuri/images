"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { kairosState } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 72時間ぶんを、リューズ40回転で巻き上げる。画面の1秒で、時計の中の1時間が過ぎる
const TURNS = 40;
const HOURS = 72;
const PX_PER_TURN = 60;

function useSound() {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => void ctx.current?.close(), []);
  const click = (f: number, gain: number, dur = 0.012) => {
    try {
      ctx.current ??= new AudioContext();
      const c = ctx.current;
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.2));
      const src = c.createBufferSource();
      src.buffer = buf;
      const flt = c.createBiquadFilter();
      flt.type = "bandpass";
      flt.frequency.value = f;
      flt.Q.value = 4;
      const g = c.createGain();
      g.gain.value = gain;
      src.connect(flt).connect(g).connect(c.destination);
      src.start();
    } catch {}
  };
  return click;
}

// 巻き上げる：リューズを上へ転がすとゼンマイが巻かれ、チクタクと動き出す。ほどけきると止まる
export default function Crown() {
  const section = useRef<HTMLElement>(null);
  const [power, setPower] = useState(0);
  const [listen, setListen] = useState(true);
  const drag = useRef<{ y: number } | null>(null);
  const knurl = useRef<SVGGElement>(null);
  const roll = useRef(0);
  const click = useSound();
  const listenRef = useRef(listen);
  listenRef.current = listen;

  useEffect(() => {
    // 節に入ったら止まった状態から始める
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top 70%",
      end: "bottom 30%",
      onToggle: (self) => {
        kairosState.wind = self.isActive;
        if (self.isActive && kairosState.power >= 1) kairosState.power = 0;
      },
    });
    let beat = 0;
    let tock = false;
    let last = -1;
    const tick = (_t: number, dtMs: number) => {
      if (!kairosState.wind) return;
      const dt = Math.min(dtMs / 1000, 0.1);
      kairosState.power = Math.max(0, kairosState.power - dt / HOURS);
      // 耳を当てると、1秒に8回のチクタクが聞こえる。ほどけるほど小さくなる
      if (kairosState.power > 0 && listenRef.current) {
        beat += dt * 8;
        if (beat >= 1) {
          beat -= 1;
          tock = !tock;
          click(tock ? 2600 : 3200, 0.05 + kairosState.power * 0.1);
        }
      }
      const p = Math.round(kairosState.power * 1000) / 1000;
      if (p !== last) {
        last = p;
        setPower(p);
      }
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
      kairosState.wind = false;
      kairosState.power = 1;
    };
    // click は毎回作り直されるが、中で使う AudioContext は ref なので最初のものでよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dy = drag.current.y - e.clientY;
    drag.current.y = e.clientY;
    if (dy <= 0) return; // 逆には回らない（手巻きは一方向）
    roll.current += dy;
    if (knurl.current) knurl.current.style.transform = `translateY(${-(roll.current % 12)}px)`;
    const before = kairosState.power;
    kairosState.power = Math.min(1, before + dy / (PX_PER_TURN * TURNS));
    // 1/4回転ごとに、爪がラチェットを送るカチッという音
    const q = PX_PER_TURN / 4;
    if (Math.floor(roll.current / q) !== Math.floor((roll.current - dy) / q)) click(kairosState.power >= 1 ? 900 : 1800, 0.25, 0.02);
  };

  const hours = Math.round(power * HOURS);
  const arc = 2 * Math.PI * 70;

  return (
    <section ref={section} className="px-[7vw] py-[12vh]" data-crown>
      <div className="grid max-w-[780px] items-center gap-10 rounded-[6px] border border-white/10 bg-[#0b0b0c]/85 p-[clamp(22px,4vw,48px)] backdrop-blur-[10px] md:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-8">
          {/* パワーリザーブの目盛り */}
          <svg viewBox="0 0 160 160" className="w-[140px]">
            <circle cx={80} cy={80} r={70} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={6} />
            <circle
              cx={80}
              cy={80}
              r={70}
              fill="none"
              stroke="#d8b56a"
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={`${arc * power} ${arc}`}
              transform="rotate(-90 80 80)"
            />
            <text x={80} y={78} textAnchor="middle" fill="#f3efe6" fontSize={30} fontWeight={300}>
              {hours}
            </text>
            <text x={80} y={100} textAnchor="middle" fill="#d8b56a" fontSize={11} letterSpacing={2}>
              HOURS
            </text>
          </svg>
          {/* リューズ：上へドラッグして巻く */}
          <svg
            viewBox="0 0 90 160"
            className="w-[70px] cursor-ns-resize touch-none select-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { y: e.clientY };
            }}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            role="slider"
            aria-label="リューズ。上へドラッグしてゼンマイを巻く"
            aria-valuenow={hours}
            aria-valuemin={0}
            aria-valuemax={HOURS}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") kairosState.power = Math.min(1, kairosState.power + 1 / TURNS);
            }}
          >
            <defs>
              <clipPath id="crown-clip">
                <rect x={20} y={20} width={50} height={120} rx={14} />
              </clipPath>
              <linearGradient id="crown-metal" x1="0" x2="1">
                <stop offset="0" stopColor="#6f5a2e" />
                <stop offset="0.45" stopColor="#f0d99a" />
                <stop offset="1" stopColor="#5a4622" />
              </linearGradient>
            </defs>
            <rect x={36} y={0} width={18} height={24} fill="#8a7440" />
            <rect x={20} y={20} width={50} height={120} rx={14} fill="url(#crown-metal)" />
            <g clipPath="url(#crown-clip)">
              <g ref={knurl}>
                {Array.from({ length: 16 }, (_, i) => (
                  <rect key={i} x={20} y={14 + i * 12} width={50} height={4} fill="#3b2f16" opacity={0.45} />
                ))}
              </g>
            </g>
          </svg>
        </div>
        <div>
          <p className="font-grotesk text-[12px] tracking-[0.3em] text-[#d8b56a]">HAND-WOUND</p>
          <h2 className="mt-3 text-[clamp(26px,3vw,40px)] leading-[1.4] font-light">ゼンマイを、巻いてみる。</h2>
          <p className="mt-4 max-w-[480px] leading-[1.9] opacity-75">
            KAIROS は、電池を使いません。右のリューズを上へ転がすように何度かドラッグすると、ゼンマイが巻かれ、背景の時計の秒針が動きはじめます。40回転で72時間。画面の1秒が、時計の中の1時間です。
          </p>
          <p className="mt-4 text-[14px] text-[#d8b56a]">
            {power === 0 ? "止まっています。" : power < 0.15 ? "そろそろ止まりそうです。振り角が小さくなっています。" : power >= 1 ? "巻き止まりです。これ以上は巻けません。" : "動いています。"}
          </p>
          <div className="mt-5 flex flex-wrap gap-3 text-[13px]">
            <button onClick={() => setListen((v) => !v)} className="rounded-full border border-white/25 px-4 py-2">
              {listen ? "耳を離す（音を消す）" : "耳を当てる（音を出す）"}
            </button>
            <button onClick={() => kairosState.reset++} className="rounded-full border border-white/25 px-4 py-2">
              時刻を合わせる
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
