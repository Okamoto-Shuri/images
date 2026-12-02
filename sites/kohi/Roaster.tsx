"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { kohiState } from "./state";

// 実際の焙煎の時間（シミュレーション上の秒）は、画面の1秒で SPEED 秒進む
const SPEED = 12;
const MAX_T = 540;
const FIRST = 0.35;
const SECOND = 0.7;

type Bean = { name: string; roast: string; price: string };

const LEVELS = [
  { max: 0.2, label: "生焼け", en: "UNDER", notes: ["青草", "穀物", "渋み"], text: "まだ豆の芯に火が通っていません。えぐみが残ります。" },
  { max: 0.4, label: "浅煎り", en: "CINNAMON", notes: ["ジャスミン", "レモン", "紅茶"], text: "1ハゼの手前で止めた、果実のような酸味の一杯。" },
  { max: 0.55, label: "中煎り", en: "MEDIUM", notes: ["キャラメル", "オレンジ", "ナッツ"], text: "1ハゼを越えたところ。甘さと酸味のつり合いがいちばん取れています。" },
  { max: 0.7, label: "中深煎り", en: "CITY", notes: ["ミルクチョコ", "黒糖", "ヘーゼル"], text: "2ハゼの直前。苦みが立ちはじめ、ミルクにも負けません。" },
  { max: 0.92, label: "深煎り", en: "FRENCH", notes: ["カカオ", "スモーク", "黒糖"], text: "2ハゼを越え、豆の表面に油が浮いています。重たいコクの一杯。" },
  { max: 99, label: "焦げ", en: "BURNT", notes: ["炭", "煙", "後悔"], text: "焼きすぎました。焙煎士も、最初の1年は何度もやります。" },
];

/** ハゼの音：ごく短いノイズを帯域を絞って鳴らす */
function createCracker() {
  const ctx = new AudioContext();
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.12));
  return {
    pop(loud: number, high: boolean) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = high ? 1.8 + Math.random() : 0.8 + Math.random() * 0.5;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = high ? 4200 : 2200;
      const g = ctx.createGain();
      g.gain.value = loud;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
    },
    close: () => ctx.close(),
  };
}

// 焙煎機：長押しで火を強め、豆の温度を上げていく。ハゼの音を聞いて、好きなところで豆を出す
export default function Roaster({ beans }: { beans: Bean[] }) {
  const sim = useRef({ running: false, t: 0, temp: 25, dev: 0, fire: false, pts: [] as number[], first: -1, second: -1 });
  const cracker = useRef<ReturnType<typeof createCracker> | null>(null);
  const path = useRef<SVGPathElement>(null);
  const tempEl = useRef<HTMLSpanElement>(null);
  const timeEl = useRef<HTMLSpanElement>(null);
  const devBar = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<"ready" | "roasting" | "done">("ready");
  const [fire, setFire] = useState(false);
  const [events, setEvents] = useState<{ first: number; second: number }>({ first: -1, second: -1 });
  const [result, setResult] = useState<{ dev: number; t: number } | null>(null);

  useEffect(() => {
    const tick = (_t: number, dtMs: number) => {
      const s = sim.current;
      const k = gsap.utils.clamp(0, 0.1, dtMs / 1000);
      kohiState.heat = gsap.utils.interpolate(kohiState.heat, s.running && s.fire ? 1 : 0, Math.min(1, k * 4));
      if (!s.running) {
        kohiState.crack = Math.max(0, kohiState.crack - k * 2);
        return;
      }
      const dt = k * SPEED;
      // 火を入れているあいだは 240℃へ、止めると 150℃へ、豆の温度がゆっくり近づく
      const target = s.fire ? 240 : 150;
      s.temp += (target - s.temp) * (1 - Math.exp(-0.012 * dt));
      s.dev += (Math.max(0, s.temp - 165) * dt) / 12000;
      s.t += dt;
      kohiState.dev = s.dev;

      // ハゼ：1ハゼはぱちぱちと大きく、2ハゼはぴちぴちと細かく
      let crack = 0;
      if (s.dev > FIRST && s.dev < FIRST + 0.14) crack = 1 - Math.abs(s.dev - (FIRST + 0.07)) / 0.07;
      if (s.dev > SECOND && s.dev < SECOND + 0.18) crack = Math.max(crack, 0.8 - Math.abs(s.dev - (SECOND + 0.09)) / 0.11);
      crack = Math.max(0, crack);
      kohiState.crack = crack;
      if (crack > 0 && cracker.current && Math.random() < crack * k * (s.dev > SECOND ? 40 : 18)) {
        cracker.current.pop(0.4 + Math.random() * 0.5, s.dev > SECOND);
      }
      if (s.first < 0 && s.dev > FIRST) {
        s.first = s.t;
        setEvents({ first: s.first, second: s.second });
      }
      if (s.second < 0 && s.dev > SECOND) {
        s.second = s.t;
        setEvents({ first: s.first, second: s.second });
      }

      // 焙煎曲線：横が時間、縦が豆の温度
      s.pts.push(s.t, s.temp);
      if (path.current) {
        let d = "";
        for (let i = 0; i < s.pts.length; i += 2) d += `${i ? "L" : "M"}${((s.pts[i] / MAX_T) * 100).toFixed(2)} ${(60 - (s.pts[i + 1] / 260) * 60).toFixed(2)}`;
        path.current.setAttribute("d", d);
      }
      if (tempEl.current) tempEl.current.textContent = s.temp.toFixed(1);
      if (timeEl.current) timeEl.current.textContent = `${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, "0")}`;
      if (devBar.current) devBar.current.style.left = `${Math.min(1, s.dev) * 100}%`;
      if (s.t >= MAX_T || s.dev > 1.15) drop();
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      cracker.current?.close();
      cracker.current = null;
      kohiState.heat = 0;
      kohiState.crack = 0;
    };
    // drop は ref しか触らないので、最初のものを使い続けてよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    if (!cracker.current) {
      try {
        cracker.current = createCracker();
      } catch {}
    }
    Object.assign(sim.current, { running: true, t: 0, temp: 25, dev: 0, fire: false, pts: [], first: -1, second: -1 });
    path.current?.setAttribute("d", "");
    kohiState.dev = 0;
    setEvents({ first: -1, second: -1 });
    setResult(null);
    setPhase("roasting");
  };

  function drop() {
    const s = sim.current;
    if (!s.running) return;
    s.running = false;
    s.fire = false;
    setFire(false);
    setResult({ dev: s.dev, t: s.t });
    setPhase("done");
  }

  const setFlame = (on: boolean) => {
    sim.current.fire = on;
    setFire(on);
  };

  const level = result ? LEVELS.find((l) => result.dev < l.max)! : null;
  const acidity = result ? gsap.utils.clamp(5, 100, 100 - result.dev * 105) : 0;
  const body = result ? gsap.utils.clamp(5, 100, 15 + result.dev * 90) : 0;
  const pick = level ? beans.find((b) => b.roast === level.label) ?? beans[1] : null;
  const mark = (t: number) => `${(t / MAX_T) * 100}%`;

  return (
    <section className="px-[6vw] py-[14vh]" data-roaster>
      <p className="text-[13px] font-bold tracking-[0.3em] text-[#c68b59]">焙煎を体験する</p>
      <h2 className="mt-4 text-[clamp(30px,4vw,56px)] leading-[1.4] font-bold">
        火を止めるのは、
        <br />
        あなたです。
      </h2>
      <p className="mt-4 max-w-[640px] leading-[1.9] opacity-80">
        生豆を入れ、ボタンを押しているあいだだけ火が強まります。背景の豆の色が変わり、やがて「ぱちぱち」とハゼの音がしたら、好きなところで豆を出してください。（音が出ます）
      </p>

      <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5 border border-[rgba(198,139,89,0.3)] bg-[rgba(27,18,12,0.85)] p-7 backdrop-blur-[8px]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] tracking-[0.2em] opacity-60">豆の温度</p>
              <p className="font-serif text-[clamp(44px,5vw,72px)] leading-none tabular-nums">
                <span ref={tempEl}>25.0</span>
                <small className="ml-1 text-[0.35em]">℃</small>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] tracking-[0.2em] opacity-60">経過</p>
              <p className="font-serif text-[32px] leading-none tabular-nums">
                <span ref={timeEl}>0:00</span>
              </p>
            </div>
          </div>

          {/* 焙煎曲線 */}
          <div className="relative">
            <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="h-[220px] w-full overflow-visible">
              {[50, 100, 150, 200, 250].map((t) => (
                <line key={t} x1={0} x2={100} y1={60 - (t / 260) * 60} y2={60 - (t / 260) * 60} stroke="rgba(243,227,207,0.1)" strokeWidth={0.3} vectorEffect="non-scaling-stroke" />
              ))}
              <path ref={path} fill="none" stroke="#f3a45b" strokeWidth={2.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
            {[50, 150, 250].map((t) => (
              <span key={t} className="absolute left-0 -translate-y-1/2 font-mono text-[10px] opacity-40" style={{ top: `${100 - (t / 260) * 100}%` }}>
                {t}℃
              </span>
            ))}
            {events.first >= 0 && (
              <span className="absolute top-0 bottom-0 border-l border-dashed border-[#f3e3cf]/50 pl-1 text-[11px]" style={{ left: mark(events.first) }}>
                1ハゼ
              </span>
            )}
            {events.second >= 0 && (
              <span className="absolute top-0 bottom-0 border-l border-dashed border-[#f3e3cf]/50 pl-1 text-[11px]" style={{ left: mark(events.second) }}>
                2ハゼ
              </span>
            )}
          </div>

          <div>
            <p className="mb-1.5 flex justify-between text-[11px] tracking-[0.2em] opacity-60">
              <span>生豆</span>
              <span>浅</span>
              <span>中</span>
              <span>深</span>
              <span>焦げ</span>
            </p>
            <div className="relative h-2 rounded-full bg-[linear-gradient(90deg,#8c9352,#c9a861,#a8693a,#7a4522,#3e2112,#150b06)]">
              {/* いまの焙煎度を指す針 */}
              <span ref={devBar} className="absolute -top-1.5 h-5 w-1 -translate-x-1/2 rounded-full bg-[#f3e3cf] shadow-[0_0_10px_#f3e3cf]" style={{ left: "0%" }} />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {phase !== "roasting" ? (
              <button onClick={start} className="rounded-full bg-[#f3e3cf] px-7 py-4 font-bold text-[#1b120c]">
                {phase === "done" ? "もう一度、生豆を入れる" : "生豆を入れる"}
              </button>
            ) : (
              <>
                <button
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setFlame(true);
                  }}
                  onPointerUp={() => setFlame(false)}
                  onPointerCancel={() => setFlame(false)}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`touch-none rounded-full px-7 py-4 font-bold transition-[background-color,box-shadow] select-none ${fire ? "bg-[#ff7a2f] text-[#1b120c] shadow-[0_0_40px_#ff7a2f]" : "border border-[#ff7a2f] text-[#ff9a5b]"}`}
                >
                  {fire ? "🔥 火を入れています" : "長押しで火を強める"}
                </button>
                <button onClick={drop} className="rounded-full border border-[#f3e3cf] px-7 py-4 font-bold">
                  豆を出す
                </button>
              </>
            )}
          </div>
        </div>

        {/* 焙煎の結果 */}
        <div className="flex flex-col border border-[rgba(198,139,89,0.3)] bg-[rgba(27,18,12,0.85)] p-7 backdrop-blur-[8px]">
          <AnimatePresence mode="wait">
            {result && level ? (
              <motion.div key="res" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col gap-4">
                <p className="text-[11px] tracking-[0.3em] opacity-60">あなたの焙煎 — {Math.floor(result.t / 60)}分{Math.floor(result.t % 60)}秒</p>
                <p className="font-serif text-[48px] leading-none">
                  {level.label} <span className="font-serif text-[16px] tracking-[0.2em] italic opacity-60">{level.en}</span>
                </p>
                <p className="leading-[1.9] opacity-80">{level.text}</p>
                {[
                  ["酸味", acidity],
                  ["コク", body],
                ].map(([l, v]) => (
                  <div key={l} className="grid grid-cols-[50px_1fr] items-center gap-3 text-[14px]">
                    <span>{l}</span>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[rgba(243,227,207,0.15)]">
                      <motion.i className="block h-full bg-[#c68b59]" initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ type: "spring", stiffness: 120, damping: 18 }} />
                    </div>
                  </div>
                ))}
                <ul className="flex flex-wrap gap-2">
                  {level.notes.map((n) => (
                    <li key={n} className="rounded-full border border-[#c68b59] px-4 py-1.5 text-[13px]">
                      {n}
                    </li>
                  ))}
                </ul>
                {pick && level.label !== "焦げ" && level.label !== "生焼け" && (
                  <p className="mt-auto border-t border-[rgba(198,139,89,0.3)] pt-4 text-[14px] leading-[1.8]">
                    この焙煎度なら <b className="text-[#f3a45b]">{pick.name}</b>（{pick.price}／200g）がおすすめです。
                  </p>
                )}
              </motion.div>
            ) : (
              <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="m-auto text-center">
                <p className="font-serif text-[64px] leading-none opacity-30">?</p>
                <p className="mt-4 text-[14px] leading-[1.9] opacity-60">{phase === "roasting" ? "豆の色と音を見ながら、止めどきを探してください。" : "豆を出すと、ここに味わいが出ます。"}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
