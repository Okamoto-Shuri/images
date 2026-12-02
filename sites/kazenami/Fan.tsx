"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { kazenamiState, power, TURBINES } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 1世帯の平均の消費電力（kW）。風車の出力を、灯る家の数に直すのに使う
const HOUSEHOLD_KW = 0.4;

/** 決まった並びの街。建物ごとに窓の格子を持つ */
function useTown() {
  return useMemo(() => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const out: { x: number; w: number; h: number; windows: { x: number; y: number; order: number }[] }[] = [];
    let x = 0;
    while (x < 600) {
      const w = 26 + Math.floor(rand() * 34);
      const h = 40 + Math.floor(rand() * 110);
      const windows = [];
      for (let wy = 150 - h + 10; wy < 142; wy += 12) for (let wx = x + 5; wx < x + w - 8; wx += 9) windows.push({ x: wx, y: wy, order: rand() });
      out.push({ x, w, h, windows });
      x += w + 3;
    }
    return out;
  }, []);
}

// 扇いで、灯す：画面の上でマウス（指）を大きく振ると風が起き、背景の風車が回って、夜の街に明かりが灯る
export default function Fan() {
  const section = useRef<HTMLElement>(null);
  const town = useTown();
  const last = useRef<{ x: number; y: number; t: number } | null>(null);
  const gust = useRef(0);
  const [wind, setWind] = useState(0);

  useEffect(() => {
    let saved = kazenamiState.wind;
    let active = false;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top 60%",
      end: "bottom 40%",
      onToggle: (self) => {
        active = self.isActive;
        if (active) {
          saved = kazenamiState.wind;
          kazenamiState.wind = 0;
        } else kazenamiState.wind = saved;
      },
    });
    let acc = 0;
    const tick = (_t: number, dtMs: number) => {
      if (!active) return;
      const dt = Math.min(dtMs / 1000, 0.1);
      // 扇ぐのをやめると、風は少しずつ弱まる
      gust.current = Math.max(0, gust.current - dt * 3.5);
      kazenamiState.wind = gsap.utils.interpolate(kazenamiState.wind, Math.min(24, gust.current), 1 - Math.exp(-dt * 3));
      acc += dtMs;
      if (acc > 80) {
        acc = 0;
        setWind(kazenamiState.wind);
      }
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
    };
  }, []);

  const onMove = (e: React.PointerEvent) => {
    const now = performance.now();
    const l = last.current;
    last.current = { x: e.clientX, y: e.clientY, t: now };
    if (!l) return;
    const dt = Math.max(1, now - l.t);
    const speed = Math.hypot(e.clientX - l.x, e.clientY - l.y) / dt; // px/ms
    // 速く振るほど強い風。1秒あたり 1500px で 12m/s ほど
    gust.current = Math.min(26, gust.current + speed * 0.5);
  };

  const mw = power(wind) * TURBINES;
  const homes = Math.round((mw * 1000) / HOUSEHOLD_KW);
  const lit = mw / (12 * TURBINES);

  return (
    <section ref={section} className="relative h-[200svh]" data-fan>
      <div className="sticky top-0 flex h-svh cursor-grab flex-col justify-end px-[7vw] pb-[10vh] active:cursor-grabbing" onPointerMove={onMove}>
        <div className="pointer-events-none w-[min(100%,640px)] rounded-[24px] border border-white/10 bg-[#0b1d2c]/85 p-7 text-[#eaf3f6] backdrop-blur-[10px]">
          <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#3fd1a0]">MAKE THE WIND</p>
          <h2 className="mt-2 text-[clamp(22px,2.6vw,34px)] leading-[1.4] font-bold">あなたの風で、街を灯す。</h2>
          <p className="mt-2 text-[13px] leading-[1.8] opacity-75">画面の上で、マウス（スマホなら指）を大きく左右に振ってください。うちわで扇ぐように。</p>

          <svg viewBox="0 0 600 150" className="mt-5 w-full">
            <rect width={600} height={150} fill="#071521" />
            {Array.from({ length: 40 }, (_, i) => (
              <circle key={i} cx={(i * 97) % 600} cy={(i * 37) % 60} r={0.9} fill="#fff" opacity={0.5} />
            ))}
            {town.map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={150 - b.h} width={b.w} height={b.h} fill="#0f2233" />
                {b.windows.map((w, j) => (
                  <rect key={j} x={w.x} y={w.y} width={5} height={6} fill={w.order < lit ? "#ffd479" : "#1b3044"} style={{ transition: "fill 0.4s" }} />
                ))}
              </g>
            ))}
          </svg>

          <div className="mt-4 grid grid-cols-3 gap-4">
            <div>
              <p className="text-[11px] opacity-60">風速</p>
              <p className="font-grotesk text-[28px] font-bold tabular-nums">
                {wind.toFixed(1)}
                <small className="ml-1 text-[12px] font-normal">m/s</small>
              </p>
            </div>
            <div>
              <p className="text-[11px] opacity-60">{TURBINES}基の出力</p>
              <p className="font-grotesk text-[28px] font-bold tabular-nums">
                {Math.round(mw)}
                <small className="ml-1 text-[12px] font-normal">MW</small>
              </p>
            </div>
            <div>
              <p className="text-[11px] opacity-60">灯っている家</p>
              <p className="font-grotesk text-[28px] font-bold text-[#ffd479] tabular-nums">
                {homes >= 10000 ? `${(homes / 10000).toFixed(1)}万` : homes.toLocaleString()}
                <small className="ml-1 text-[12px] font-normal text-[#eaf3f6]">世帯</small>
              </p>
            </div>
          </div>
          <p className="mt-2 text-[12px] opacity-60">
            {wind < 3 ? "風が弱すぎて、風車はまだ回りません（3m/s から発電します）。" : wind >= 12 ? "定格出力に届きました。これ以上強くしても、出力は増えません。" : "もう少し強く。出力は風速の3乗で増えます。"}
          </p>
        </div>
      </div>
    </section>
  );
}
