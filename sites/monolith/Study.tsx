"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { monolithState, sunPosition } from "./state";

const SEASONS = [
  { label: "夏至", decl: 23.44 },
  { label: "春分・秋分", decl: 0 },
  { label: "冬至", decl: -23.44 },
];

const DIRS = ["南", "南西", "西", "北西", "北", "北東", "東", "南東"];
const dirName = (az: number) => DIRS[((Math.round(az / (Math.PI / 4)) % 8) + 8) % 8];
const fmtHour = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

// 光の設計室：時刻と季節を変えると太陽が動き、模型の影が伸び縮みする。区画をクリックすると建て増しできる
export default function Study() {
  const [hour, setHour] = useState(15);
  const [season, setSeason] = useState(1);
  const [built, setBuilt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const play = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    monolithState.hour = hour;
  }, [hour]);
  useEffect(() => {
    monolithState.decl = SEASONS[season].decl;
  }, [season]);

  // 建て増しの数は Scene 側のクリックで変わるので、少しの間隔で数えなおす
  useEffect(() => {
    const id = window.setInterval(() => setBuilt(monolithState.extra.reduce((n, v) => n + (v > 0 ? 1 : 0), 0)), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => () => void play.current?.kill(), []);

  const toggleDay = () => {
    if (playing) {
      play.current?.kill();
      setPlaying(false);
      return;
    }
    const o = { h: hour >= 18.5 ? 5 : hour };
    setPlaying(true);
    play.current = gsap.to(o, {
      h: 19,
      duration: (19 - o.h) * 0.9,
      ease: "none",
      onUpdate: () => setHour(Math.round(o.h * 12) / 12),
      onComplete: () => setPlaying(false),
    });
  };

  const { alt, az } = sunPosition(hour, SEASONS[season].decl);
  const altDeg = (alt * 180) / Math.PI;
  const up = altDeg > 0.5;
  const shadow = up ? 30 / Math.tan(alt) : Infinity;

  return (
    <div className="pointer-events-auto w-[min(380px,100%)] bg-[rgba(233,231,226,0.92)] p-7 text-[#111] shadow-[0_30px_60px_rgba(0,0,0,0.15)] backdrop-blur-[6px]" data-study-panel>
      <p className="font-mono text-[12px] tracking-[0.1em]">(03) 光の設計室</p>
      <h2 className="mt-3 text-[clamp(28px,2.6vw,40px)] leading-[1.25] font-black tracking-[-0.02em]">
        かたちは、
        <br />
        光に従う。
      </h2>
      <p className="mt-3 text-[13px] leading-[1.9]">
        東京（北緯35.7度）の太陽を動かして、模型の影を確かめてください。区画をクリックすると、
        <span className="text-[#c8452c]">朱色の建物</span>を建て増しできます。
      </p>

      <div className="mt-6">
        <p className="mb-2 flex justify-between font-mono text-[12px]">
          <span>時刻</span>
          <span className="text-[20px] font-bold tabular-nums">{fmtHour(hour)}</span>
        </p>
        <input
          type="range"
          min={5}
          max={19}
          step={1 / 12}
          value={hour}
          onChange={(e) => {
            play.current?.kill();
            setPlaying(false);
            setHour(Number(e.target.value));
          }}
          className="w-full accent-[#c8452c]"
          aria-label="時刻"
        />
        <button onClick={toggleDay} className="mt-2 font-mono text-[12px] underline underline-offset-4">
          {playing ? "■ 止める" : "▶ 一日を流す"}
        </button>
      </div>

      <div className="mt-5 flex gap-1">
        {SEASONS.map((s, i) => (
          <button
            key={s.label}
            onClick={() => setSeason(i)}
            className={`flex-1 border border-[#111] py-2 text-[12px] font-bold transition-colors ${season === i ? "bg-[#111] text-[#e9e7e2]" : ""}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t-2 border-[#111] pt-5">
        <div>
          <dt className="text-[11px] opacity-60">太陽の高さ</dt>
          <dd className="font-inter text-[26px] font-black tabular-nums">{up ? `${altDeg.toFixed(1)}°` : "日没"}</dd>
        </div>
        <div>
          <dt className="text-[11px] opacity-60">太陽の方角</dt>
          <dd className="text-[22px] font-black">{up ? dirName(az) : "—"}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[11px] opacity-60">高さ30mの建物が落とす影</dt>
          <dd className="font-inter text-[26px] font-black tabular-nums">
            {up ? (shadow > 999 ? "999m 以上" : `${shadow.toFixed(0)}m`) : "—"}
            {up && <span className="ml-2 font-jp text-[12px] font-normal">（{dirName(az + Math.PI)}へ）</span>}
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex items-center justify-between text-[12px]">
        <span>建て増した区画：{built}</span>
        <button
          onClick={() => {
            monolithState.extra.fill(0);
            monolithState.version++;
          }}
          disabled={!built}
          className="underline underline-offset-4 disabled:opacity-30"
        >
          更地に戻す
        </button>
      </div>
    </div>
  );
}
