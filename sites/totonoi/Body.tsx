"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import { PHASES, totonoiState } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 段階ごとの早送り。サウナは1秒で30秒、水風呂は1秒で10秒。外気浴の呼吸だけは本当の時間で
const SPEED = [30, 10, 1];
const BREATHS = 4;

type Breath = { inhale: number; exhale: number };
type Log = { sauna: number; peak: number; water: number; breaths: Breath[] };

/** 段階ごとの点数（0〜100）。心拍と時間が、ちょうどよい範囲にあるほど高い */
function scoreOf(log: Log) {
  const s = log.peak < 100 ? 40 + (log.peak - 85) * 3 : log.peak <= 125 ? 100 : Math.max(0, 100 - (log.peak - 125) * 8);
  const w = log.water < 30 ? 30 + log.water : log.water <= 90 ? 100 : Math.max(10, 100 - (log.water - 90) * 1.2);
  const b = log.breaths.length ? log.breaths.reduce((a, x) => a + (x.inhale >= 3 && x.inhale <= 5.5 ? 50 : 20) + (x.exhale >= 5 ? 50 : x.exhale * 8), 0) / log.breaths.length : 0;
  return { s: Math.round(Math.max(0, s)), w: Math.round(w), b: Math.round(b), total: Math.round(s * 0.35 + w * 0.3 + b * 0.35) };
}

// からだで、ととのう：心拍を見ながら、サウナと水風呂を出るタイミングを自分で決め、最後は外気浴で深く呼吸する
export default function Body() {
  const section = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(-1); // -1 まだ, 0 サウナ, 1 水風呂, 2 外気浴, 3 結果
  const [view, setView] = useState({ t: 0, hr: 70 });
  const [breath, setBreath] = useState<{ phase: "in" | "out" | "idle"; since: number }>({ phase: "idle", since: 0 });
  const [log, setLog] = useState<Log>({ sauna: 0, peak: 70, water: 0, breaths: [] });
  const sim = useRef({ stage: -1, t: 0, hr: 70, trace: [] as number[] });
  const [trace, setTrace] = useState<number[]>([]);
  const breathRef = useRef(breath);
  breathRef.current = breath;

  useEffect(() => {
    let saved = totonoiState.phase;
    let active = false;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top 55%",
      end: "bottom 45%",
      onToggle: (self) => {
        active = self.isActive;
        if (active) {
          saved = totonoiState.phase;
          totonoiState.phase = Math.max(0, Math.min(2, sim.current.stage));
        } else totonoiState.phase = saved;
      },
    });
    let acc = 0;
    let traceAcc = 0;
    const tick = (_t: number, dtMs: number) => {
      const s = sim.current;
      if (s.stage < 0 || s.stage > 2) return;
      const dt = Math.min(dtMs / 1000, 0.1) * SPEED[s.stage];
      s.t += dt;
      // 心拍は、段階ごとの行き先へ近づいていく。サウナに長くいるほど、行き先そのものが上がる
      const target = s.stage === 0 ? 72 + s.t * 0.16 : s.stage === 1 ? 72 : breathRef.current.phase === "out" ? 58 : 66;
      const rate = s.stage === 0 ? 0.004 : s.stage === 1 ? 0.03 : 0.25;
      s.hr += (target - s.hr) * (1 - Math.exp(-dt * rate));
      if (active) totonoiState.phase = s.stage;
      traceAcc += dtMs;
      if (traceAcc > 250) {
        traceAcc = 0;
        s.trace.push(s.hr);
      }
      acc += dtMs;
      if (acc > 80) {
        acc = 0;
        setView({ t: s.t, hr: s.hr });
        setTrace([...s.trace]);
      }
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
    };
  }, []);

  const go = (next: number) => {
    const s = sim.current;
    if (next === 0) {
      Object.assign(s, { stage: 0, t: 0, hr: 72, trace: [] });
      setLog({ sauna: 0, peak: 72, water: 0, breaths: [] });
      setBreath({ phase: "idle", since: 0 });
    } else if (next === 1) {
      const { t, hr } = s;
      setLog((l) => ({ ...l, sauna: t, peak: hr }));
      s.t = 0;
    } else if (next === 2) {
      const { t } = s;
      setLog((l) => ({ ...l, water: t }));
      s.t = 0;
    }
    s.stage = next;
    setStage(next);
    totonoiState.phase = Math.min(2, next);
  };

  // 外気浴：押しているあいだ吸って、離したら吐く
  const inhale = () => {
    if (sim.current.stage !== 2 || breathRef.current.phase === "in") return;
    const now = performance.now();
    const b = breathRef.current;
    if (b.phase === "out") {
      // 吐き終わり＝次の吸い始め。前の吐く長さを記録する
      setLog((l) => {
        const last = l.breaths[l.breaths.length - 1];
        const breaths = [...l.breaths.slice(0, -1), { ...last, exhale: (now - b.since) / 1000 }];
        return { ...l, breaths };
      });
    }
    setBreath({ phase: "in", since: now });
  };
  const exhale = () => {
    const b = breathRef.current;
    if (sim.current.stage !== 2 || b.phase !== "in") return;
    const now = performance.now();
    setLog((l) => ({ ...l, breaths: [...l.breaths, { inhale: (now - b.since) / 1000, exhale: 0 }] }));
    setBreath({ phase: "out", since: now });
  };

  // 規定の回数を吐き終えたら（最後の吐く息は5秒で区切る）結果へ
  useEffect(() => {
    if (stage !== 2 || breath.phase !== "out" || log.breaths.length < BREATHS) return;
    const id = window.setTimeout(() => {
      setLog((l) => {
        const last = l.breaths[l.breaths.length - 1];
        return { ...l, breaths: [...l.breaths.slice(0, -1), { ...last, exhale: Math.max(last.exhale, 5) }] };
      });
      sim.current.stage = 3;
      setStage(3);
    }, 5000);
    return () => window.clearTimeout(id);
  }, [stage, breath, log.breaths.length]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || sim.current.stage !== 2) return;
      e.preventDefault();
      inhale();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || sim.current.stage !== 2) return;
      e.preventDefault();
      exhale();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  });

  const hot = stage === 0 && view.hr > 125;
  const cur = stage >= 0 && stage <= 2 ? PHASES[stage] : null;
  const sc = scoreOf(log);
  const mm = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  // 心拍の記録を折れ線に
  const line = trace.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, trace.length - 1)) * 300).toFixed(1)} ${(80 - ((v - 50) / 90) * 80).toFixed(1)}`).join(" ");

  return (
    <section ref={section} className="px-[7vw] py-[14vh]" data-body>
      <div className="mx-auto grid max-w-[1000px] gap-10 rounded-[20px] border border-white/12 bg-black/40 p-[clamp(22px,4vw,48px)] backdrop-blur-[14px] md:grid-cols-[1fr_1fr]">
        <div>
          <p className="font-grotesk text-[12px] font-bold tracking-[0.3em] text-[#ff7a3d]">HEART RATE</p>
          <h2 className="mt-3 font-mincho text-[clamp(28px,3.6vw,48px)] leading-[1.45] font-semibold">出るタイミングは、心臓に聞く。</h2>
          <p className="mt-3 text-[14px] leading-[1.9] opacity-75">
            サウナは心拍が 110〜125 になったら出どき。水風呂は1分ほど。最後の外気浴は、ボタン（スペースキー）を押しているあいだ吸って、離して長く吐く。これを{BREATHS}回。
          </p>

          <div className="mt-6 flex items-center gap-5">
            <motion.span
              className="grid size-16 place-items-center rounded-full text-[28px]"
              style={{ background: hot ? "#ff3d3d" : cur?.color ?? "#ffffff33" }}
              animate={stage >= 0 && stage <= 2 ? { scale: [1, 1.18, 1] } : { scale: 1 }}
              transition={{ duration: 60 / view.hr, repeat: Infinity, ease: "easeOut" }}
              aria-hidden
            >
              ♥
            </motion.span>
            <div>
              <p className="font-grotesk text-[56px] leading-none font-light tabular-nums">
                {Math.round(stage < 0 ? 70 : view.hr)}
                <small className="ml-1 text-[14px] opacity-60">bpm</small>
              </p>
              <p className="mt-1 text-[13px] opacity-70">{cur ? `${cur.name} ${mm(view.t)}` : stage === 3 ? "おつかれさまでした" : "入る前"}</p>
            </div>
          </div>

          <svg viewBox="0 0 300 80" className="mt-5 h-[80px] w-full" preserveAspectRatio="none" aria-hidden>
            <rect x={0} y={80 - ((125 - 50) / 90) * 80} width={300} height={(15 / 90) * 80} fill="#ff7a3d" opacity={0.12} />
            <path d={line} fill="none" stroke="#fbf3ea" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="text-[11px] opacity-50">帯は、サウナの出どき（110〜125bpm）</p>
        </div>

        <div className="flex flex-col justify-center gap-4">
          <AnimatePresence mode="wait">
            {stage === -1 && (
              <motion.div key="start" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="leading-[2] opacity-85">1セットだけ、早送りで体験してみましょう。サウナは30倍、水風呂は10倍の速さで進みます。</p>
                <button onClick={() => go(0)} className="mt-6 rounded-full bg-[#ff7a3d] px-8 py-4 font-bold text-[#1a0f0a]">
                  サウナに入る
                </button>
              </motion.div>
            )}
            {stage === 0 && (
              <motion.div key="sauna" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="leading-[2] opacity-85">
                  {view.hr < 100 ? "じわじわ温まってきました。" : view.hr <= 125 ? "汗が玉になってきた。そろそろ出どきです。" : "のぼせそうです！ 早く出て。"}
                </p>
                <button onClick={() => go(1)} className="mt-6 rounded-full border-2 border-[#6ec6ff] px-8 py-4 font-bold text-[#6ec6ff]">
                  出て、水風呂へ →
                </button>
              </motion.div>
            )}
            {stage === 1 && (
              <motion.div key="water" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="leading-[2] opacity-85">
                  {view.t < 30 ? "冷たい！ 息をゆっくり吐いて。" : view.t <= 90 ? "肌のまわりに、ぬるい膜（羽衣）ができました。" : "冷えすぎです。そろそろ上がりましょう。"}
                </p>
                <button onClick={() => go(2)} className="mt-6 rounded-full border-2 border-[#b8e0a8] px-8 py-4 font-bold text-[#b8e0a8]">
                  上がって、外気浴へ →
                </button>
              </motion.div>
            )}
            {stage === 2 && (
              <motion.div key="rest" className="flex flex-col items-center" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <button
                  onPointerDown={(e) => {
                    e.preventDefault();
                    inhale();
                  }}
                  onPointerUp={exhale}
                  onPointerLeave={exhale}
                  className="relative grid size-[200px] touch-none place-items-center rounded-full select-none"
                  aria-label="押して吸う、離して吐く"
                >
                  <motion.span
                    className="absolute inset-0 rounded-full bg-[#b8e0a8]/25"
                    animate={{ scale: breath.phase === "in" ? 1 : 0.45 }}
                    transition={{ duration: breath.phase === "in" ? 4 : 6, ease: "easeInOut" }}
                  />
                  <span className="relative text-[15px] font-bold">{breath.phase === "in" ? "吸って…" : breath.phase === "out" ? "吐いて…" : "押して吸う"}</span>
                </button>
                <p className="mt-3 text-[13px] opacity-70">
                  呼吸 {Math.min(BREATHS, log.breaths.length)} / {BREATHS}
                </p>
              </motion.div>
            )}
            {stage === 3 && (
              <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="text-[13px] opacity-70">ととのい度</p>
                <p className="font-grotesk text-[72px] leading-none font-light" style={{ color: sc.total >= 80 ? "#b8e0a8" : "#ff7a3d" }}>
                  {sc.total}
                </p>
                <p className="mt-3 font-mincho text-[20px] font-semibold">
                  {sc.total >= 85 ? "ととのいました。" : sc.total >= 65 ? "あと少しで、ととのいそう。" : "今日は、ゆっくり湯船でもどうぞ。"}
                </p>
                <ul className="mt-4 space-y-1 text-[13px] opacity-80">
                  <li>
                    サウナ {mm(log.sauna)}・最高 {Math.round(log.peak)}bpm — {sc.s}点
                  </li>
                  <li>
                    水風呂 {mm(log.water)} — {sc.w}点
                  </li>
                  <li>
                    外気浴の呼吸（吐く息 平均 {(log.breaths.reduce((a, b) => a + b.exhale, 0) / Math.max(1, log.breaths.length)).toFixed(1)}秒） — {sc.b}点
                  </li>
                </ul>
                <button onClick={() => go(0)} className="mt-6 rounded-full border border-white/25 px-6 py-3 text-[14px] font-bold">
                  もう1セット
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
