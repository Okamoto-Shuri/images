"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { AnimatePresence, motion } from "motion/react";
import { profile, ridgeState, ROUTES } from "./state";

gsap.registerPlugin(ScrollTrigger);

// 画面の1秒で、道の上の4分が過ぎる
const TIME_SCALE = 240;
const GEARS = [
  { label: "軽い", k: 0.8 },
  { label: "ふつう", k: 1.2 },
  { label: "重い", k: 1.7 },
];
const LOCAL_BEST = 3 * 3600 + 20 * 60;

const fmt = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ヒルクライム：左右のペダルを交互に踏むと進む。坂がきついほど重く、重いギアほど平地で速い
export default function Pedal() {
  const prof = useMemo(() => profile(0, 240), []);
  const total = prof[prof.length - 1].km;
  const section = useRef<HTMLElement>(null);
  const sim = useRef({ km: 0, v: 0, t: 0, next: "L" as "L" | "R", strokes: [] as number[], running: false, done: false });
  const [gear, setGear] = useState(1);
  const gearRef = useRef(gear);
  gearRef.current = gear;
  const [view, setView] = useState({ km: 0, v: 0, rpm: 0, grade: 0, m: prof[0].m, t: 0 });
  const [finish, setFinish] = useState<number | null>(null);
  const [foot, setFoot] = useState<"L" | "R" | null>(null);

  const at = (km: number) => {
    const i = Math.min(prof.length - 2, Math.max(0, prof.findIndex((p) => p.km >= km) - 1));
    const a = prof[i];
    const b = prof[i + 1];
    const grade = ((b.m - a.m) / Math.max(1, (b.km - a.km) * 1000)) * 100;
    return { grade, m: a.m + ((b.m - a.m) * (km - a.km)) / Math.max(1e-6, b.km - a.km) };
  };

  useEffect(() => {
    let prevRoute = ridgeState.route;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top 60%",
      end: "bottom 40%",
      onToggle: (self) => {
        if (self.isActive) {
          prevRoute = ridgeState.route;
          ridgeState.route = 0;
          ridgeState.progress = sim.current.km / total;
        } else {
          ridgeState.route = prevRoute;
          ridgeState.progress = 1;
        }
      },
    });
    let acc = 0;
    const tick = (_t: number, dtMs: number) => {
      const s = sim.current;
      if (!s.running) return;
      const dt = Math.min(dtMs / 1000, 0.1);
      const { grade, m } = at(s.km);
      // 空気抵抗と坂の重さで減速する。下り坂では勝手に速くなる
      s.v = Math.max(0, s.v - (0.25 * s.v + grade * 0.9) * dt);
      s.v = Math.min(s.v, 70);
      s.km += (s.v / 3600) * dt * TIME_SCALE;
      s.t += dt * TIME_SCALE;
      if (s.km >= total) {
        s.km = total;
        s.running = false;
        s.done = true;
        setFinish(s.t);
      }
      ridgeState.progress = s.km / total;
      const now = performance.now();
      s.strokes = s.strokes.filter((x) => now - x < 2000);
      acc += dtMs;
      if (acc > 100) {
        acc = 0;
        setView({ km: s.km, v: s.v, rpm: s.strokes.length * 15, grade, m, t: s.t });
      }
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
    };
    // at は prof から決まる純粋な関数なので、最初のものでよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  // 左右交互に踏んだときだけ進む。同じ足を続けて踏んでも空回り
  const press = (side: "L" | "R") => {
    const s = sim.current;
    if (s.done) return;
    setFoot(side);
    window.setTimeout(() => setFoot(null), 120);
    if (side !== s.next) return;
    s.next = side === "L" ? "R" : "L";
    s.running = true;
    s.strokes.push(performance.now());
    const { grade } = at(s.km);
    const g = GEARS[gearRef.current].k;
    // 重いギアは1回で大きく進むが、急な坂では踏み込めない
    s.v += Math.max(0.3, 2.4 * g - Math.max(0, grade) * 0.18 * g * g);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const r = section.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > innerHeight) return;
      if (e.key === "f" || e.key === "F" || e.key === "ArrowLeft") press("L");
      else if (e.key === "j" || e.key === "J" || e.key === "ArrowRight") press("R");
      else if (e.key === "1" || e.key === "2" || e.key === "3") setGear(Number(e.key) - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const reset = () => {
    Object.assign(sim.current, { km: 0, v: 0, t: 0, next: "L", strokes: [], running: false, done: false });
    ridgeState.progress = 0;
    setFinish(null);
    setView({ km: 0, v: 0, rpm: 0, grade: 0, m: prof[0].m, t: 0 });
  };

  const path = useMemo(() => {
    const maxM = Math.max(...prof.map((p) => p.m));
    const minM = Math.min(...prof.map((p) => p.m));
    return prof.map((p, i) => `${i ? "L" : "M"}${((p.km / total) * 600).toFixed(1)} ${(110 - ((p.m - minM) / (maxM - minM)) * 90).toFixed(1)}`).join(" ");
  }, [prof, total]);

  const pedal = (side: "L" | "R") => (
    <button
      onPointerDown={(e) => {
        e.preventDefault();
        press(side);
      }}
      className={`grid h-20 flex-1 touch-none place-items-center rounded-2xl border-2 font-grotesk text-[18px] font-bold transition-colors select-none ${
        foot === side ? "border-[#ff5a1f] bg-[#ff5a1f] text-white" : sim.current.next === side ? "border-[#ff5a1f] text-[#ff5a1f]" : "border-[#1d3b2a]/20 text-[#1d3b2a]/50"
      }`}
    >
      {side === "L" ? "左 [F]" : "右 [J]"}
    </button>
  );

  return (
    <section ref={section} className="relative h-[200svh]" data-pedal>
      <div className="sticky top-0 flex h-svh items-end px-[7vw] pb-[10vh] max-md:pb-16">
        <div className="w-[min(100%,460px)] rounded-[22px] border border-[#1d3b2a]/10 bg-[#f2efe6]/90 p-7 backdrop-blur-[10px]">
          <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#ff5a1f]">HILL CLIMB — {ROUTES[0].name}</p>
          <h2 className="mt-2 text-[clamp(22px,2.4vw,30px)] leading-[1.4] font-bold">峠まで、自分の脚で。</h2>
          <p className="mt-2 text-[13px] leading-[1.8] opacity-70">F と J（またはボタン）を左右交互に踏むと進みます。坂では重いギアが踏めません。1・2・3キーでギアを変えられます。</p>

          <div className="mt-4 grid grid-cols-4 gap-3">
            {[
              { k: "速度", v: view.v.toFixed(0), u: "km/h" },
              { k: "ケイデンス", v: String(view.rpm), u: "rpm" },
              { k: "勾配", v: view.grade.toFixed(1), u: "%" },
              { k: "標高", v: Math.round(view.m).toLocaleString(), u: "m" },
            ].map((s) => (
              <div key={s.k}>
                <p className="text-[10px] opacity-60">{s.k}</p>
                <p className="font-grotesk text-[22px] leading-tight font-bold tabular-nums">
                  {s.v}
                  <small className="ml-0.5 text-[10px] font-normal">{s.u}</small>
                </p>
              </div>
            ))}
          </div>

          <svg viewBox="0 0 600 120" preserveAspectRatio="none" className="mt-3 h-[70px] w-full">
            <path d={`${path} L600 120 L0 120 Z`} fill="#1d3b2a" fillOpacity={0.08} />
            <path d={path} fill="none" stroke="#1d3b2a" strokeOpacity={0.4} strokeWidth={2} vectorEffect="non-scaling-stroke" />
            <line x1={(view.km / total) * 600} x2={(view.km / total) * 600} y1={0} y2={120} stroke="#ff5a1f" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="mt-1 flex justify-between font-grotesk text-[12px] tabular-nums">
            <span>
              {view.km.toFixed(1)} / {total.toFixed(0)} km
            </span>
            <span>{fmt(view.t)}</span>
          </p>

          <div className="mt-4 flex gap-1">
            {GEARS.map((g, i) => (
              <button key={g.label} onClick={() => setGear(i)} className={`flex-1 rounded-full border py-1.5 text-[12px] ${gear === i ? "border-[#1d3b2a] bg-[#1d3b2a] text-[#f2efe6]" : "border-[#1d3b2a]/20"}`}>
                {i + 1}. {g.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-3">
            {pedal("L")}
            {pedal("R")}
          </div>

          <AnimatePresence>
            {finish !== null && (
              <motion.div className="mt-4 rounded-xl bg-[#ff5a1f]/10 p-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="font-bold">
                  完走！ {fmt(finish)}
                  <span className="ml-2 text-[13px] font-normal">{finish < LOCAL_BEST ? "常連さんの平均より速い！" : `常連さんの平均は ${fmt(LOCAL_BEST)}`}</span>
                </p>
                <button onClick={reset} className="mt-2 text-[13px] underline underline-offset-4">
                  もう一度走る
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
