"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

// 寝台の音：線路のつなぎ目の音、雨、遠くの踏切、車内の空調。つまみで混ぜて、自分の眠れる夜汽車をつくる
const LAYERS = [
  { key: "rail", name: "線路の音", sub: "ガタン、ゴトン" },
  { key: "rain", name: "雨", sub: "窓をたたく雨" },
  { key: "bell", name: "踏切", sub: "遠くで鳴っては去る" },
  { key: "air", name: "空調", sub: "低い、一定の音" },
] as const;
type Key = (typeof LAYERS)[number]["key"];

function noiseBuffer(ctx: AudioContext, sec: number) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  // 少し低域寄りのノイズ
  for (let i = 0; i < d.length; i++) d[i] = last = last * 0.6 + (Math.random() * 2 - 1) * 0.4;
  return b;
}

class Night {
  ctx = new AudioContext();
  gains = {} as Record<Key, GainNode>;
  private timer = 0;
  speed = 90; // km/h
  private next = 0;
  private bellAt = 0;
  private noise: AudioBuffer;

  constructor() {
    const ctx = this.ctx;
    this.noise = noiseBuffer(ctx, 2);
    const master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    LAYERS.forEach(({ key }) => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(master);
      this.gains[key] = g;
    });
    // 雨と空調は、ノイズをフィルタに通してずっと鳴らす
    const loop = (key: Key, type: BiquadFilterType, freq: number, q: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      s.connect(f).connect(this.gains[key]);
      s.start();
    };
    loop("rain", "highpass", 2500, 0.5);
    loop("air", "lowpass", 180, 0.7);
    this.next = ctx.currentTime + 0.1;
    this.bellAt = ctx.currentTime + 3;
    this.timer = window.setInterval(() => this.schedule(), 50);
  }

  /** 車輪がレールのつなぎ目を踏む音。2両ぶんの台車で「ガタン、ゴトン」と2回ずつ */
  private clack(t: number, gain: number) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 420;
    f.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(f).connect(g).connect(this.gains.rail);
    s.start(t, Math.random());
    s.stop(t + 0.12);
  }

  private schedule() {
    const ctx = this.ctx;
    // レール25mごとに1回。速いほど間隔が詰まる
    const gap = 25 / (this.speed / 3.6);
    while (this.next < ctx.currentTime + 0.2) {
      const t = this.next;
      this.clack(t, 0.9);
      this.clack(t + 0.11, 0.7);
      this.clack(t + gap * 0.45, 0.8);
      this.clack(t + gap * 0.45 + 0.11, 0.6);
      this.next += gap;
    }
    // 踏切は、近づいて去るように音程と音量を変えて鳴らす
    if (ctx.currentTime > this.bellAt) {
      const t0 = ctx.currentTime + 0.1;
      for (let i = 0; i < 10; i++) {
        const t = t0 + i * 0.36;
        const k = Math.sin((i / 9) * Math.PI);
        const o = ctx.createOscillator();
        o.frequency.value = 880 * (1.03 - i * 0.006);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.02 + 0.2 * k, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g).connect(this.gains.bell);
        o.start(t);
        o.stop(t + 0.32);
      }
      this.bellAt = ctx.currentTime + 12 + Math.random() * 10;
    }
  }

  set(key: Key, v: number) {
    this.gains[key].gain.setTargetAtTime(v * (key === "rain" ? 0.5 : key === "air" ? 1.4 : 1), this.ctx.currentTime, 0.2);
  }

  close() {
    window.clearInterval(this.timer);
    this.ctx.close();
  }
}

const PRESETS: { name: string; mix: Record<Key, number>; speed: number }[] = [
  { name: "いつもの夜", mix: { rail: 0.7, rain: 0, bell: 0.3, air: 0.4 }, speed: 90 },
  { name: "雨の山陰線", mix: { rail: 0.5, rain: 0.8, bell: 0.1, air: 0.3 }, speed: 70 },
  { name: "駆け抜ける", mix: { rail: 1, rain: 0, bell: 0.5, air: 0.2 }, speed: 130 },
];

export default function Sleep() {
  const night = useRef<Night | null>(null);
  const [on, setOn] = useState(false);
  const [mix, setMix] = useState<Record<Key, number>>(PRESETS[0].mix);
  const [speed, setSpeed] = useState(PRESETS[0].speed);

  useEffect(() => () => night.current?.close(), []);
  useEffect(() => {
    const n = night.current;
    if (!n) return;
    LAYERS.forEach(({ key }) => n.set(key, on ? mix[key] : 0));
    n.speed = speed;
  }, [mix, speed, on]);

  const toggle = () => {
    night.current ??= new Night();
    night.current.ctx.resume();
    setOn((v) => !v);
  };

  // 線路の音の間隔（秒）を、画面の揺れの周期にも使う
  const gap = 25 / (speed / 3.6);

  return (
    <section className="relative bg-[#070d22] px-[5vw] py-[14vh]" data-sleep>
      <div className="mx-auto grid max-w-[1000px] gap-10 md:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="font-grotesk text-[11px] font-bold tracking-[0.35em] text-[#ffd98a]">SOUNDS OF THE NIGHT</p>
          <h2 className="mt-3 font-mincho text-[clamp(28px,3.8vw,52px)] leading-[1.35] font-extrabold">眠りにつく音を、選ぶ。</h2>
          <p className="mt-4 text-[14px] leading-[1.9] opacity-75">寝台の枕もとで聞こえる音を、つまみで混ぜてみてください。レールのつなぎ目を踏む音は、速さに合わせて間隔が変わります。</p>
          {/* 寝台の窓。音に合わせて、ゆっくり揺れる */}
          <motion.div
            className="relative mt-8 aspect-[16/9] overflow-hidden rounded-[18px] border-[6px] border-[#2a3558] bg-[linear-gradient(#0b1433,#1d2a55)]"
            animate={on ? { y: [0, 1.5, 0, 1, 0] } : { y: 0 }}
            transition={{ duration: gap, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="absolute top-[18%] right-[20%] size-10 rounded-full bg-[#ffe9b0] shadow-[0_0_40px_#ffe9b0]" />
            {on && mix.rain > 0.05 &&
              Array.from({ length: 24 }, (_, i) => (
                <motion.i
                  key={i}
                  className="absolute top-0 h-5 w-px bg-white/40"
                  style={{ left: `${(i * 41) % 100}%`, opacity: mix.rain }}
                  animate={{ y: ["-10%", "700%"] }}
                  transition={{ duration: 0.9 + (i % 5) * 0.12, repeat: Infinity, delay: (i % 7) * 0.13, ease: "linear" }}
                />
              ))}
            <motion.div
              className="absolute bottom-0 left-0 flex h-[30%] w-[200%] items-end"
              animate={on ? { x: ["0%", "-50%"] } : { x: "0%" }}
              transition={{ duration: 900 / speed, repeat: Infinity, ease: "linear" }}
            >
              {Array.from({ length: 40 }, (_, i) => (
                <span key={i} className="mx-[1%] bg-[#050914]" style={{ width: "3%", height: `${30 + ((i * 53) % 70)}%` }} />
              ))}
            </motion.div>
          </motion.div>
        </div>

        <div className="flex flex-col justify-center gap-5 rounded-[22px] border border-[#ffd98a]/15 bg-[#0d1226] p-6">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.name} onClick={() => (setMix(p.mix), setSpeed(p.speed))} className="rounded-full border border-[#ffd98a]/30 px-3.5 py-1.5 text-[12px] text-[#ffd98a]">
                {p.name}
              </button>
            ))}
          </div>
          {LAYERS.map((l) => (
            <label key={l.key} className="block">
              <span className="flex justify-between text-[13px]">
                <span className="font-bold">{l.name}</span>
                <span className="opacity-50">{l.sub}</span>
              </span>
              <input type="range" min={0} max={1} step={0.01} value={mix[l.key]} onChange={(e) => setMix((m) => ({ ...m, [l.key]: +e.target.value }))} className="mt-2 w-full accent-[#ffd98a]" />
            </label>
          ))}
          <label className="block">
            <span className="flex justify-between text-[13px]">
              <span className="font-bold">走る速さ</span>
              <span className="font-grotesk">{speed} km/h</span>
            </span>
            <input type="range" min={40} max={160} step={5} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="mt-2 w-full accent-[#ffd98a]" />
          </label>
          <button onClick={toggle} className={`mt-2 rounded-full py-3.5 text-[14px] font-bold ${on ? "border border-[#ffd98a]/40 text-[#ffd98a]" : "bg-[#ffd98a] text-[#070d22]"}`}>
            {on ? "■ 音を止める" : "▶ 寝台の音を聞く（音が出ます）"}
          </button>
        </div>
      </div>
    </section>
  );
}
