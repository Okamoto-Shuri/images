"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Magnetic from "@/components/Magnetic";
import { charsIn, fadeUp } from "@/lib/anim";
import { PRESETS, STEPS, TRACKS, engine, type Params, type Pattern, type Track } from "./engine";
import Ear from "./Ear";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// 鍵盤（Aマイナー）とドラムの割り当て
const KEYS: Record<string, { track: Track; semi?: number; label: string }> = {
  a: { track: "bass", semi: 0, label: "A" },
  s: { track: "bass", semi: 2, label: "B" },
  d: { track: "bass", semi: 3, label: "C" },
  f: { track: "bass", semi: 5, label: "D" },
  g: { track: "bass", semi: 7, label: "E" },
  h: { track: "bass", semi: 8, label: "F" },
  j: { track: "bass", semi: 10, label: "G" },
  k: { track: "bass", semi: 12, label: "A" },
  z: { track: "kick", label: "KICK" },
  x: { track: "snare", label: "SNR" },
  c: { track: "hat", label: "HAT" },
};

type KnobDef = { key: keyof Params; label: string; min: number; max: number; step: number; fmt: (v: number) => string; log?: boolean };
const KNOBS: KnobDef[] = [
  { key: "cutoff", label: "CUTOFF", min: 120, max: 6000, step: 1, fmt: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`), log: true },
  { key: "reso", label: "RESO", min: 0.5, max: 22, step: 0.1, fmt: (v) => v.toFixed(1) },
  { key: "decay", label: "DECAY", min: 0.06, max: 0.9, step: 0.01, fmt: (v) => `${Math.round(v * 1000)}ms` },
  { key: "space", label: "SPACE", min: 0, max: 1, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { key: "bpm", label: "TEMPO", min: 70, max: 160, step: 1, fmt: (v) => `${Math.round(v)}` },
  { key: "swing", label: "SWING", min: 0, max: 0.4, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
];

/** 上下にドラッグして回すつまみ。ホイールと矢印キーでも動く */
function Knob({ def, value, onChange, size = 64 }: { def: KnobDef; value: number; onChange: (v: number) => void; size?: number }) {
  const start = useRef(0);
  // 対数のつまみは、0〜1 の位置と値を行き来する
  const toPos = (v: number) => (def.log ? Math.log(v / def.min) / Math.log(def.max / def.min) : (v - def.min) / (def.max - def.min));
  const fromPos = (p: number) => {
    const c = gsap.utils.clamp(0, 1, p);
    const v = def.log ? def.min * Math.pow(def.max / def.min, c) : def.min + c * (def.max - def.min);
    return Math.round(v / def.step) * def.step;
  };
  const pos = toPos(value);
  const a0 = -135;
  const a = a0 + pos * 270;
  const arc = (from: number, to: number, r: number) => {
    const p = (d: number) => [50 + Math.cos(((d - 90) * Math.PI) / 180) * r, 50 + Math.sin(((d - 90) * Math.PI) / 180) * r];
    const [x0, y0] = p(from);
    const [x1, y1] = p(to);
    return `M${x0} ${y0} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  return (
    <motion.div
      role="slider"
      tabIndex={0}
      aria-label={def.label}
      aria-valuemin={def.min}
      aria-valuemax={def.max}
      aria-valuenow={Number(value.toFixed(2))}
      aria-valuetext={def.fmt(value)}
      data-lenis-prevent
      className="flex cursor-ns-resize touch-none flex-col items-center gap-1 outline-none select-none focus-visible:[&_svg]:drop-shadow-[0_0_6px_#8f7bff]"
      onPanStart={() => (start.current = pos)}
      onPan={(_, info) => onChange(fromPos(start.current - info.offset.y / 160))}
      onWheel={(e) => onChange(fromPos(pos - Math.sign(e.deltaY) * 0.03))}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowRight") (e.preventDefault(), onChange(fromPos(pos + 0.03)));
        if (e.key === "ArrowDown" || e.key === "ArrowLeft") (e.preventDefault(), onChange(fromPos(pos - 0.03)));
      }}
      whileTap={{ scale: 0.95 }}
    >
      <svg viewBox="0 0 100 100" style={{ width: size, height: size }} aria-hidden>
        <path d={arc(a0, 135, 44)} className="fill-none stroke-white/12" strokeWidth={6} strokeLinecap="round" />
        {pos > 0.005 && <path d={arc(a0, a, 44)} className="fill-none stroke-[#8f7bff]" strokeWidth={6} strokeLinecap="round" />}
        <circle cx={50} cy={50} r={32} className="fill-[#17151f] stroke-white/10" strokeWidth={1} />
        <line x1={50} y1={50} x2={50} y2={24} className="stroke-[#f1eee8]" strokeWidth={4} strokeLinecap="round" transform={`rotate(${a} 50 50)`} />
      </svg>
      <span className="font-mono text-[10px] tracking-[0.15em] opacity-60">{def.label}</span>
      <span className="font-mono text-[12px] tabular-nums">{def.fmt(value)}</span>
    </motion.div>
  );
}

/* ---------- 信号の流れを見せる小さな計器 ---------- */

function Scope() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const buf = new Uint8Array(256);
    let raf = 0;
    const draw = () => {
      const w = (c.width = c.clientWidth * 2);
      const h = (c.height = c.clientHeight * 2);
      g.clearRect(0, 0, w, h);
      g.strokeStyle = "rgba(255,255,255,0.08)";
      g.beginPath();
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      g.stroke();
      const a = engine.analyser;
      g.strokeStyle = "#5ef0c8";
      g.lineWidth = 3;
      g.beginPath();
      if (a && engine.playing) {
        a.getByteTimeDomainData(buf);
        for (let i = 0; i < buf.length; i++) {
          const x = (i / (buf.length - 1)) * w;
          const y = (buf[i] / 255) * h;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
      } else {
        g.moveTo(0, h / 2);
        g.lineTo(w, h / 2);
      }
      g.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="h-[110px] w-full" aria-label="オシロスコープ" />;
}

/** 実際の BiquadFilterNode から周波数特性を取り出して描く */
function FilterCurve({ cutoff, reso }: { cutoff: number; reso: number }) {
  const [d, setD] = useState("");
  useEffect(() => {
    const N = 120;
    const freq = new Float32Array(N);
    for (let i = 0; i < N; i++) freq[i] = 30 * Math.pow(16000 / 30, i / (N - 1));
    const mag = new Float32Array(N);
    const phase = new Float32Array(N);
    const probe = engine.probe;
    if (probe) {
      probe.frequency.value = cutoff;
      probe.Q.value = reso;
      probe.getFrequencyResponse(freq, mag, phase);
    } else {
      // まだ音を出していないときは、同じ形を近似で描く
      for (let i = 0; i < N; i++) {
        const r = freq[i] / cutoff;
        const q = Math.pow(10, reso / 20);
        mag[i] = 1 / Math.sqrt(Math.pow(1 - r * r, 2) + Math.pow(r / q, 2));
      }
    }
    const pts = Array.from(mag, (m, i) => {
      const db = gsap.utils.clamp(-36, 24, 20 * Math.log10(Math.max(m, 1e-4)));
      return `${((i / (N - 1)) * 100).toFixed(2)},${(10 + ((24 - db) / 60) * 80).toFixed(2)}`;
    });
    setD(`M${pts.join(" L")}`);
  }, [cutoff, reso]);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-[110px] w-full" aria-label="フィルターの周波数特性">
      <line x1={0} x2={100} y1={50} y2={50} className="stroke-white/8" vectorEffect="non-scaling-stroke" />
      <path d={d} className="fill-none stroke-[#8f7bff]" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function EnvShape({ decay }: { decay: number }) {
  const w = 100;
  const pts = Array.from({ length: 60 }, (_, i) => {
    const t = (i / 59) * 1.0;
    const v = t < 0.01 ? t / 0.01 : Math.exp(-(t - 0.01) / (decay / 4.5));
    return `${(t * w).toFixed(2)},${(95 - v * 85).toFixed(2)}`;
  });
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-[110px] w-full" aria-label="エンベロープ">
      <path d={`M0,95 L${pts.join(" L")}`} className="fill-[#ffd23a]/10 stroke-[#ffd23a]" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Echoes({ space, bpm }: { space: number; bpm: number }) {
  const gap = (60 / bpm) * 0.75;
  const fb = 0.25 + space * 0.35;
  return (
    <svg viewBox="0 0 100 100" className="h-[110px] w-full" aria-label="ディレイのやまびこ">
      {Array.from({ length: 8 }, (_, i) => {
        const x = 8 + i * gap * 22;
        const v = i === 0 ? 1 : Math.min(1, space * 1.6) * Math.pow(fb, i - 1);
        return x < 100 && <circle key={i} cx={x} cy={50} r={3 + v * 16} className="fill-[#ff5b3a]" opacity={Math.max(0.06, v)} />;
      })}
    </svg>
  );
}

/* ---------- ページ ---------- */

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const [pattern, setPattern] = useState<Pattern>(() => structuredClone(engine.pattern));
  const [params, setParams] = useState<Params>({ ...engine.params });
  const [preset, setPreset] = useState(PRESETS[0].name);
  const [pressed, setPressed] = useState<string | null>(null);

  // 再生位置は AudioContext の時刻が基準。画面のフレームごとに確かめる
  useEffect(() => {
    let raf = 0;
    let last = -2;
    const tick = () => {
      const s = engine.currentStep();
      if (s !== last) setStep((last = s));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      engine.stop();
    };
  }, []);

  const toggle = useCallback(async () => {
    if (engine.playing) {
      engine.stop();
      setPlaying(false);
    } else {
      await engine.start();
      setPlaying(true);
    }
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey) return;
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        toggle();
        return;
      }
      const k = KEYS[e.key.toLowerCase()];
      if (!k || e.repeat) return;
      engine.live(k.track, k.semi);
      setPressed(e.key.toLowerCase());
    };
    const up = () => setPressed(null);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [toggle]);

  const setParam = (k: keyof Params, v: number) => {
    engine.set(k, v);
    setParams((p) => ({ ...p, [k]: v }));
  };
  const flip = (t: Track, s: number) => {
    engine.pattern[t][s] = !engine.pattern[t][s];
    setPattern(structuredClone(engine.pattern));
    if (engine.pattern[t][s] && !engine.playing) engine.live(t, t === "bass" ? engine.notes[s] : 0);
  };
  const load = (name: string) => {
    const p = PRESETS.find((x) => x.name === name)!;
    engine.pattern = structuredClone(p.pattern);
    engine.notes = [...p.notes];
    engine.set("bpm", p.bpm);
    engine.set("swing", p.swing);
    setPattern(structuredClone(p.pattern));
    setParams({ ...engine.params });
    setPreset(name);
  };
  const clear = () => {
    TRACKS.forEach(({ key }) => engine.pattern[key].fill(false));
    setPattern(structuredClone(engine.pattern));
    setPreset("");
  };

  useGSAP(
    () => {
      charsIn("[data-title]", { stagger: 0.05, delay: 0.3 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 16, stagger: 0.1, delay: 0.8 });
      gsap.from("[data-panel]", { opacity: 0, y: 60, duration: 1.2, ease: "expo.out", delay: 0.6 });
      const q = (s: string) => root.current!.querySelector(s)!;
      fadeUp("[data-module]", q("[data-flow]"), { stagger: 0.12 });
      // モジュールをつなぐ線を、左から描いていく
      gsap.from("[data-wire]", {
        scaleX: 0,
        transformOrigin: "left center",
        stagger: 0.15,
        duration: 0.8,
        ease: "power2.inOut",
        scrollTrigger: { trigger: "[data-flow]", start: "top 70%" },
      });
      fadeUp("[data-spec] > *", q("[data-spec]"), { stagger: 0.08 });
    },
    { scope: root },
  );

  const knob = (k: keyof Params, size?: number) => (
    <Knob key={k} def={KNOBS.find((d) => d.key === k)!} value={params[k]} onChange={(v) => setParam(k, v)} size={size} />
  );

  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <Scene />
        <SiteChrome slug="hertz" />
        <main ref={root} className="relative z-1 font-jp text-[#f1eee8]">
          <section className="flex min-h-svh flex-col justify-between gap-10 px-[5vw] pt-[110px] pb-[90px]">
            <div className="max-w-[520px]">
              <p className="font-mono text-[11px] tracking-[0.3em] text-[#5ef0c8]">HERTZ INSTRUMENTS — HAMAMATSU</p>
              <h1 className="mt-4 font-syne text-[clamp(40px,6vw,92px)] leading-[1.1] font-extrabold" data-title data-intro>
                鳴らして、
                <br />
                確かめる。
              </h1>
              <div className="mt-5 flex flex-col gap-3 text-[14px] leading-[1.9] opacity-80" data-hero-sub>
                <p>HZ-16は、手のひらサイズの16ステップ・シンセサイザー。この画面の音源は、実機と同じ仕組みで音を合成しています。</p>
                <p className="text-[12px] opacity-70">♪ 音が出ます。音量に気をつけてください。</p>
              </div>
            </div>

            {/* 本体のパネル */}
            <div
              className="mx-auto w-full max-w-[1180px] rounded-[26px] border border-white/10 bg-[#100e17]/85 p-[clamp(14px,2vw,26px)] shadow-[0_40px_120px_rgba(0,0,0,0.5)] backdrop-blur-[18px]"
              data-panel
            >
              <div className="flex flex-wrap items-center gap-4">
                <p className="font-syne text-[22px] font-extrabold tracking-[0.04em]">HZ-16</p>
                <motion.button
                  onClick={toggle}
                  whileTap={{ scale: 0.93 }}
                  className={`flex items-center gap-2 rounded-full px-6 py-3 text-[13px] font-bold ${playing ? "bg-[#f1eee8] text-[#07060c]" : "bg-[#ff5b3a] text-[#07060c]"}`}
                  aria-pressed={playing}
                >
                  <span className={`size-2.5 ${playing ? "bg-[#07060c]" : "rounded-full bg-[#07060c] animate-blink"}`} />
                  {playing ? "STOP" : "PLAY"}
                </motion.button>
                <div className="flex gap-1 rounded-full bg-white/6 p-1">
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      onClick={() => load(p.name)}
                      className="relative rounded-full px-3.5 py-2 font-mono text-[11px]"
                      aria-pressed={preset === p.name}
                    >
                      {preset === p.name && <motion.span layoutId="hertz-preset" className="absolute inset-0 rounded-full bg-white/15" />}
                      <span className="relative">{p.name}</span>
                    </button>
                  ))}
                  <button onClick={clear} className="rounded-full px-3.5 py-2 font-mono text-[11px] opacity-60 hover:opacity-100">
                    CLEAR
                  </button>
                </div>
                <p className="ml-auto font-mono text-[11px] opacity-50 max-md:hidden">SPACE 再生 · A〜K ベース · Z X C ドラム</p>
              </div>

              <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center">
                {/* ステップ */}
                <div className="min-w-0 flex-1 overflow-x-auto" data-lenis-prevent>
                  <div className="flex min-w-[640px] flex-col gap-1.5">
                    {TRACKS.map((t) => (
                      <div key={t.key} className="flex items-center gap-2">
                        <span className="w-12 shrink-0 font-mono text-[10px] tracking-[0.1em] opacity-60">{t.name}</span>
                        <div className="grid flex-1 grid-cols-16 gap-1">
                          {pattern[t.key].map((on, s) => (
                            <motion.button
                              key={s}
                              onClick={() => flip(t.key, s)}
                              whileTap={{ scale: 0.85 }}
                              className={`aspect-square rounded-[5px] transition-[background-color,box-shadow] duration-100 ${s % 4 === 0 ? "ml-0.5" : ""}`}
                              style={{
                                background: on
                                  ? t.color
                                  : step === s
                                    ? "rgba(255,255,255,0.22)"
                                    : s % 8 < 4
                                      ? "rgba(255,255,255,0.07)"
                                      : "rgba(255,255,255,0.04)",
                                boxShadow: on && step === s ? `0 0 18px ${t.color}` : "none",
                                opacity: on && step !== s && step >= 0 ? 0.78 : 1,
                              }}
                              aria-label={`${t.name} ${s + 1}`}
                              aria-pressed={on}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center gap-2">
                      <span className="w-12 shrink-0" />
                      <div className="grid flex-1 grid-cols-16 gap-1">
                        {Array.from({ length: STEPS }, (_, s) => (
                          <span key={s} className={`h-1 rounded-full transition-colors duration-75 ${step === s ? "bg-[#5ef0c8]" : "bg-white/8"}`} />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                {/* つまみ */}
                <div className="grid shrink-0 grid-cols-6 gap-2 lg:grid-cols-3 lg:gap-x-4">{KNOBS.map((d) => knob(d.key, 54))}</div>
              </div>

              {/* 鍵盤 */}
              <div className="mt-4 flex gap-1 max-sm:hidden">
                {Object.entries(KEYS).map(([key, k]) => (
                  <motion.button
                    key={key}
                    onPointerDown={() => (engine.live(k.track, k.semi), setPressed(key))}
                    onPointerUp={() => setPressed(null)}
                    onPointerLeave={() => pressed === key && setPressed(null)}
                    animate={{
                      y: pressed === key ? 3 : 0,
                      backgroundColor: pressed === key ? (k.track === "bass" ? "#8f7bff" : "#ff5b3a") : "rgba(255,255,255,0.06)",
                    }}
                    transition={{ duration: 0.06 }}
                    className={`flex h-12 flex-col items-center justify-end rounded-[8px] pb-1.5 font-mono text-[10px] ${k.track === "bass" ? "flex-1" : "w-16"}`}
                  >
                    <span className="opacity-90">{k.label}</span>
                    <span className="opacity-40">{key.toUpperCase()}</span>
                  </motion.button>
                ))}
              </div>
            </div>
          </section>

          {/* 信号の流れ */}
          <section className="px-[5vw] py-[16vh]" data-flow>
            <p className="font-mono text-[11px] tracking-[0.3em] text-[#8f7bff]">SIGNAL FLOW</p>
            <h2 className="mt-3 max-w-[760px] font-syne text-[clamp(30px,4vw,56px)] leading-[1.3] font-extrabold">音が生まれるまでの、4つの部品</h2>
            <p className="mt-4 max-w-[560px] text-[14px] leading-[1.9] opacity-75">
              上のパネルで再生しながら、つまみを回してみてください。波形も特性も、いま鳴っている音から描いています。
            </p>
            <div className="mt-12 grid items-stretch gap-4 lg:grid-cols-[1fr_24px_1fr_24px_1fr_24px_1fr]">
              {(
                [
                  ["01", "OSCILLATOR", "発振器", "のこぎり波と、1オクターブ下の矩形波を重ねて、太い音の素をつくります。", <Scope key="s" />, null],
                  [
                    "02",
                    "FILTER",
                    "フィルター",
                    "高い倍音を削って、音の明るさを決めます。RESOを上げると、削る境目が鳴きはじめます。",
                    <FilterCurve key="f" cutoff={params.cutoff} reso={params.reso} />,
                    ["cutoff", "reso"],
                  ],
                  [
                    "03",
                    "ENVELOPE",
                    "エンベロープ",
                    "音の立ち上がりと消え方。DECAYが短いほど、はじけるような音になります。",
                    <EnvShape key="e" decay={params.decay} />,
                    ["decay"],
                  ],
                  [
                    "04",
                    "SPACE",
                    "ディレイ",
                    "付点8分のやまびこを重ねて、空間の広がりを足します。",
                    <Echoes key="d" space={params.space} bpm={params.bpm} />,
                    ["space"],
                  ],
                ] as const
              ).map(([no, en, jp, body, viz, knobs], i) => (
                <div key={no} className="contents">
                  {i > 0 && (
                    <div className="hidden items-center lg:flex" aria-hidden>
                      <span className="h-px w-full bg-gradient-to-r from-[#8f7bff] to-[#5ef0c8]" data-wire />
                    </div>
                  )}
                  <article className="flex flex-col rounded-[20px] border border-white/10 bg-[#100e17]/80 p-5 backdrop-blur-[12px]" data-module>
                    <p className="font-mono text-[11px] opacity-50">
                      {no} / {en}
                    </p>
                    <h3 className="mt-1 text-[20px] font-bold">{jp}</h3>
                    <div className="mt-4 rounded-[12px] bg-black/40 px-2">{viz}</div>
                    <p className="mt-4 flex-1 text-[13px] leading-[1.85] opacity-75">{body}</p>
                    {knobs && <div className="mt-4 flex gap-4">{knobs.map((k) => knob(k, 48))}</div>}
                  </article>
                </div>
              ))}
            </div>
          </section>

          <Ear onBeforePlay={() => (engine.stop(), setPlaying(false))} />

          {/* 仕様と価格 */}
          <section className="px-[5vw] pt-[6vh] pb-[18vh]">
            <div
              className="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] gap-10 rounded-[26px] border border-white/10 bg-[#100e17]/80 p-[clamp(24px,4vw,56px)] backdrop-blur-[14px] md:grid-cols-[1.2fr_1fr]"
              data-spec
            >
              <div>
                <p className="font-mono text-[11px] tracking-[0.3em] text-[#ffd23a]">HZ-16</p>
                <h2 className="mt-3 font-syne text-[clamp(28px,3.4vw,46px)] leading-[1.3] font-extrabold">電池で8時間、どこでも鳴らせる。</h2>
                <p className="mt-4 text-[14px] leading-[1.9] opacity-75">
                  浜松の工房で、1台ずつ組み立てています。つまみは削り出しのアルミ、ケースは再生ポリカーボネートです。
                </p>
                <div className="mt-8 flex flex-wrap items-end gap-6">
                  <p className="font-syne text-[48px] leading-none font-extrabold">¥89,800</p>
                  <Magnetic>
                    <a
                      href="#"
                      onClick={(e) => e.preventDefault()}
                      className="block rounded-full bg-[#f1eee8] px-7 py-3.5 text-[14px] font-bold text-[#07060c]"
                    >
                      予約する
                    </a>
                  </Magnetic>
                </div>
                <p className="mt-4 text-[12px] opacity-50">※ 架空の楽器メーカーです</p>
              </div>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5 text-[13px]">
                {[
                  ["シーケンサー", "16ステップ × 4トラック"],
                  ["音源", "アナログモデリング"],
                  ["電源", "単3電池4本 / USB-C"],
                  ["連続再生", "約8時間"],
                  ["接続", "USB-MIDI · 同期入出力"],
                  ["重さ", "780g"],
                ].map(([k, v]) => (
                  <div key={k} className="border-t border-white/12 pt-3">
                    <dt className="text-[11px] opacity-55">{k}</dt>
                    <dd className="mt-1">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </main>
        <AnimatePresence>
          {playing && (
            <motion.p
              key="rec"
              className="pointer-events-none fixed top-[26px] left-1/2 z-50 -translate-x-1/2 font-mono text-[11px] tracking-[0.25em] text-[#ff5b3a]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              ● {Math.round(params.bpm)} BPM
            </motion.p>
          )}
        </AnimatePresence>
      </SmoothScroll>
    </MotionConfig>
  );
}
