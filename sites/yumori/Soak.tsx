"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { yumoriState } from "./state";

// 画面の1秒で、湯の中の30秒が過ぎる
const SPEED = 30;

const BATHS = [
  { id: "gensen", name: "源泉の湯", temp: 43, best: 5, body: "熱めの源泉かけ流し。短く入って、しゃきっと。" },
  { id: "roten", name: "露天風呂", temp: 41, best: 10, body: "山の風に当たりながら、ほどよい温度で。" },
  { id: "nuru", name: "ぬる湯", temp: 38, best: 20, body: "体温に近い湯。長く浸かって、眠るように。" },
];

/** 湯の音：ノイズを低い帯域だけ通して、ゆっくり揺らす */
function createWater() {
  const ctx = new AudioContext();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 500;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start();
  return {
    set: (on: boolean) => g.gain.setTargetAtTime(on ? 0.08 : 0, ctx.currentTime, 0.4),
    close: () => ctx.close(),
  };
}

type Result = { minutes: number; bath: (typeof BATHS)[number]; flushed: boolean };

// ひと風呂：長押しで湯に浸かり、離すと上がる。長く入りすぎると、のぼせる
export default function Soak() {
  const [bath, setBath] = useState(1);
  const [soaking, setSoaking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const sim = useRef({ t: 0, body: 36.5, on: false });
  const timeEl = useRef<HTMLSpanElement>(null);
  const bodyEl = useRef<HTMLSpanElement>(null);
  const water = useRef<ReturnType<typeof createWater> | null>(null);
  const bathRef = useRef(bath);
  bathRef.current = bath;

  useEffect(() => {
    const tick = (_t: number, dtMs: number) => {
      const s = sim.current;
      const dt = Math.min(dtMs / 1000, 0.1);
      const b = BATHS[bathRef.current];
      if (s.on) {
        s.t += dt * SPEED;
        // 体温は湯の温度に向かって少しずつ上がる
        s.body += (b.temp - s.body) * (1 - Math.exp(-dt * SPEED * 0.0012));
        // 目安の時間の1.6倍を越えるとのぼせはじめる
        yumoriState.flush = gsap.utils.clamp(0, 1, (s.t / 60 - b.best * 1.6) / (b.best * 0.8));
        if (yumoriState.flush >= 1) finish(true);
      } else {
        s.body += (36.5 - s.body) * (1 - Math.exp(-dt * 0.8));
        yumoriState.flush = Math.max(0, yumoriState.flush - dt * 0.6);
      }
      if (timeEl.current) timeEl.current.textContent = `${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, "0")}`;
      if (bodyEl.current) bodyEl.current.textContent = s.body.toFixed(1);
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      water.current?.close();
      yumoriState.soak = 0;
      yumoriState.flush = 0;
    };
    // finish は ref と set 関数しか触らないので、最初のものを使い続けてよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    if (sim.current.on) return;
    try {
      water.current ??= createWater();
      water.current.set(true);
    } catch {}
    Object.assign(sim.current, { t: 0, on: true });
    yumoriState.soak = 1;
    setSoaking(true);
    setResult(null);
  };

  function finish(flushed = false) {
    const s = sim.current;
    if (!s.on) return;
    s.on = false;
    water.current?.set(false);
    yumoriState.soak = 0;
    setSoaking(false);
    setResult({ minutes: s.t / 60, bath: BATHS[bathRef.current], flushed });
  }

  const verdict = (r: Result) => {
    if (r.flushed) return { t: "のぼせました。", b: "湯船のふちに腰かけて、冷たい水を一杯。長湯は、ぬる湯でどうぞ。" };
    const ratio = r.minutes / r.bath.best;
    if (ratio < 0.5) return { t: "からすの行水。", b: "もう少しゆっくり。肩まで浸かって、10数えるところから。" };
    if (ratio <= 1.3) return { t: "ちょうどいい湯加減。", b: `${r.bath.temp}℃なら、${r.bath.best}分前後がいちばん体がほぐれます。` };
    return { t: "少し長湯でした。", b: "上がったら、休憩処の麦茶で水分を。" };
  };

  return (
    <section className="relative h-[200svh]" data-soak>
      <div className="sticky top-0 flex h-svh flex-col items-center justify-end gap-6 px-[7vw] pb-[12vh] text-center">
        {/* のぼせると、画面の縁から赤く染まる */}
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300"
          style={{ opacity: soaking ? 1 : 0, background: "radial-gradient(ellipse at center, transparent 45%, rgba(255,255,255,0.28) 100%)" }}
        />
        <FlushVeil />

        <div className="relative [text-shadow:0_2px_16px_rgba(0,0,0,0.45)]">
          <p className="font-grotesk text-[12px] tracking-[0.3em] text-[#e8b86b] uppercase">Take a bath</p>
          <h2 className="mt-2 font-mincho text-[clamp(28px,3.6vw,48px)] font-semibold">ひと風呂、浸かっていく。</h2>
          <p className="mt-2 text-[14px] opacity-90">湯を選んで、ボタンを押しているあいだ湯の中へ。離すと上がります。</p>
        </div>

        <div className="relative flex flex-wrap justify-center gap-2">
          {BATHS.map((b, i) => (
            <button
              key={b.id}
              disabled={soaking}
              onClick={() => setBath(i)}
              className={`rounded-full border px-4 py-2 text-[13px] backdrop-blur-[6px] ${bath === i ? "border-[#e8b86b] bg-[#e8b86b] text-[#0f1a1c]" : "border-white/30 bg-black/20"}`}
            >
              {b.name} {b.temp}℃
            </button>
          ))}
        </div>

        <div className="relative flex items-center gap-4 rounded-[28px] border border-white/15 bg-[#0f1a1c]/55 px-5 py-5 sm:gap-8 sm:px-8 backdrop-blur-[10px]">
          <div className="text-left">
            <p className="text-[11px] tracking-[0.2em] opacity-60">入浴</p>
            <p className="font-grotesk text-[32px] leading-none font-light tabular-nums">
              <span ref={timeEl}>0:00</span>
            </p>
          </div>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              start();
            }}
            onPointerUp={() => finish()}
            onPointerCancel={() => finish()}
            onContextMenu={(e) => e.preventDefault()}
            className={`grid size-[110px] touch-none place-content-center rounded-full font-mincho text-[16px] whitespace-pre-line transition-[transform,background-color] select-none ${soaking ? "scale-95 bg-[#e8b86b] text-[#0f1a1c]" : "border-2 border-[#e8b86b] text-[#e8b86b]"}`}
          >
            {soaking ? "浸かっています" : "長押しで\n浸かる"}
          </button>
          <div className="text-right">
            <p className="text-[11px] tracking-[0.2em] opacity-60">体温</p>
            <p className="font-grotesk text-[32px] leading-none font-light tabular-nums">
              <span ref={bodyEl}>36.5</span>℃
            </p>
          </div>
        </div>

        <div className="relative min-h-[5.5em] max-w-[460px]">
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div key="r" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="[text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
                <p className="font-mincho text-[24px]">
                  {verdict(result).t}
                  <span className="ml-2 font-grotesk text-[14px] opacity-70">{result.minutes.toFixed(1)}分</span>
                </p>
                <p className="mt-1 text-[14px] leading-[1.8] opacity-90">{verdict(result).b}</p>
              </motion.div>
            ) : (
              <motion.p key="h" initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} exit={{ opacity: 0 }} className="text-[13px] leading-[1.8] [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
                {BATHS[bath].body}（目安 {BATHS[bath].best}分 · 画面の1秒が湯の中の30秒）
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

// のぼせ具合に合わせて、画面を赤く染める
function FlushVeil() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tick = () => {
      if (el.current) el.current.style.opacity = String(yumoriState.flush * 0.85);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  return <div ref={el} className="pointer-events-none fixed inset-0 z-0 opacity-0" style={{ background: "radial-gradient(ellipse at center, rgba(255,90,60,0.1) 30%, rgba(200,30,20,0.55) 100%)" }} />;
}
