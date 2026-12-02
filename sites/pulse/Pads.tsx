"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { pulseState } from "./state";

type Voice = "kick" | "snare" | "hat" | "clap" | "bass1" | "bass2" | "stab" | "siren";

// x: 地形のどこに波紋を落とすか（-1 左 〜 1 右）、s: 波紋の強さ、hype: 盛り上がりへの寄与
const PADS: { v: Voice; key: string; label: string; jp: string; color: string; x: number; s: number; hype: number }[] = [
  { v: "kick", key: "A", label: "KICK", jp: "キック", color: "#ff2e88", x: 0, s: 1.8, hype: 0.05 },
  { v: "snare", key: "S", label: "SNARE", jp: "スネア", color: "#ff7ab8", x: -0.3, s: 1.2, hype: 0.04 },
  { v: "hat", key: "D", label: "HAT", jp: "ハイハット", color: "#28f7ff", x: 0.5, s: 0.5, hype: 0.02 },
  { v: "clap", key: "F", label: "CLAP", jp: "クラップ", color: "#a26bff", x: -0.6, s: 1, hype: 0.04 },
  { v: "bass1", key: "J", label: "BASS A", jp: "ベース", color: "#ffd43b", x: -0.9, s: 1.4, hype: 0.04 },
  { v: "bass2", key: "K", label: "BASS C", jp: "ベース", color: "#ffb03b", x: 0.9, s: 1.4, hype: 0.04 },
  { v: "stab", key: "L", label: "STAB", jp: "和音", color: "#7dff9b", x: 0.25, s: 1.3, hype: 0.05 },
  { v: "siren", key: ";", label: "SIREN", jp: "サイレン", color: "#ff5b3a", x: 0, s: 2, hype: 0.08 },
];

const BPM = 124;
const STEP = 60 / BPM / 4;

/** 叩いた音をその場で合成する小さなドラムマシン */
function createKit() {
  const ctx = new AudioContext();
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -14;
  const master = ctx.createGain();
  master.gain.value = 0.8;
  out.connect(master).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const env = (g: GainNode, t: number, peak: number, dec: number) => {
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
  };
  const noiseHit = (t: number, type: BiquadFilterType, f: number, peak: number, dec: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.value = f;
    const g = ctx.createGain();
    env(g, t, peak, dec);
    src.connect(flt).connect(g).connect(out);
    src.start(t);
    src.stop(t + dec + 0.05);
  };
  const tone = (t: number, type: OscillatorType, f: number, peak: number, dec: number, cutoff = 4000, f2?: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dec * 0.4);
    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(cutoff, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.15), t + dec);
    const g = ctx.createGain();
    env(g, t, peak, dec);
    o.connect(flt).connect(g).connect(out);
    o.start(t);
    o.stop(t + dec + 0.05);
  };

  const play = (v: Voice, t = ctx.currentTime) => {
    switch (v) {
      case "kick":
        tone(t, "sine", 160, 1, 0.45, 8000, 42);
        break;
      case "snare":
        noiseHit(t, "highpass", 1200, 0.5, 0.18);
        tone(t, "triangle", 190, 0.4, 0.1);
        break;
      case "hat":
        noiseHit(t, "highpass", 7500, 0.25, 0.05);
        break;
      case "clap":
        [0, 0.012, 0.026].forEach((d) => noiseHit(t + d, "bandpass", 1500, 0.5, 0.12));
        break;
      case "bass1":
        tone(t, "sawtooth", 55, 0.55, 0.35, 900);
        break;
      case "bass2":
        tone(t, "sawtooth", 65.41, 0.55, 0.35, 900);
        break;
      case "stab":
        [220, 261.63, 329.63].forEach((f) => tone(t, "square", f, 0.12, 0.3, 3000));
        break;
      case "siren": {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(500, t);
        o.frequency.linearRampToValueAtTime(1400, t + 0.35);
        o.frequency.linearRampToValueAtTime(500, t + 0.7);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, t);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.75);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + 0.8);
        break;
      }
    }
  };
  return { ctx, play, close: () => ctx.close() };
}

// 叩けるドラムパッド。叩くと地形に波紋が立ち、盛り上がりが満ちると DROP する
export default function Pads({ onDrop }: { onDrop: () => void }) {
  const kit = useRef<ReturnType<typeof createKit> | null>(null);
  const loop = useRef({ on: false, next: 0, step: 0, id: 0 });
  const hypeBar = useRef<HTMLSpanElement>(null);
  const hypeNum = useRef<HTMLSpanElement>(null);
  const [lit, setLit] = useState<Record<string, number>>({});
  const [loopOn, setLoopOn] = useState(false);
  const [judge, setJudge] = useState<{ t: string; id: number } | null>(null);
  const [drops, setDrops] = useState(0);
  const [hits, setHits] = useState(0);

  const ensure = () => {
    if (!kit.current) kit.current = createKit();
    if (kit.current.ctx.state === "suspended") kit.current.ctx.resume();
    return kit.current;
  };

  const hit = (i: number) => {
    const p = PADS[i];
    const k = ensure();
    k.play(p.v);
    pulseState.hits.push({ x: p.x + (Math.random() - 0.5) * 0.2, s: p.s, hue: i });
    if (p.v === "kick" || p.v === "siren") pulseState.beat = Math.max(pulseState.beat, 0.5);
    setLit((l) => ({ ...l, [p.v]: (l[p.v] ?? 0) + 1 }));
    window.setTimeout(() => setLit((l) => ({ ...l, [p.v]: Math.max(0, (l[p.v] ?? 1) - 1) })), 140);
    setHits((n) => n + 1);

    // ループ中は、8分音符の拍に近いほど盛り上がる
    let gain = p.hype * 0.5;
    if (loop.current.on) {
      const beat = STEP * 2;
      const phase = ((k.ctx.currentTime - loop.current.id) % beat + beat) % beat;
      const off = Math.min(phase, beat - phase);
      if (off < 0.045) {
        gain *= 2.2;
        setJudge({ t: "PERFECT", id: Date.now() });
      } else if (off < 0.09) {
        gain *= 1.4;
        setJudge({ t: "GOOD", id: Date.now() });
      }
    }
    pulseState.hype = Math.min(1, pulseState.hype + gain);
    if (pulseState.hype >= 1) {
      pulseState.hype = 0;
      pulseState.beat = 1;
      k.play("siren");
      k.play("kick");
      setDrops((n) => n + 1);
      onDrop();
    }
  };

  // 盛り上がりは少しずつ冷める。表示は毎フレーム直接書き換える
  useEffect(() => {
    const tick = (_t: number, dtMs: number) => {
      pulseState.hype = Math.max(0, pulseState.hype - (dtMs / 1000) * 0.035);
      if (hypeBar.current) hypeBar.current.style.transform = `scaleX(${pulseState.hype})`;
      if (hypeNum.current) hypeNum.current.textContent = String(Math.round(pulseState.hype * 100));

      // ループ：先読みして 16 分音符ごとに鳴らす
      const L = loop.current;
      const k = kit.current;
      if (L.on && k) {
        while (L.next < k.ctx.currentTime + 0.12) {
          const s = L.step % 16;
          if (s % 4 === 0) k.play("kick", L.next);
          if (s % 4 === 2) k.play("hat", L.next);
          if (s === 4 || s === 12) k.play("clap", L.next);
          L.next += STEP;
          L.step++;
        }
      }
    };
    gsap.ticker.add(tick);

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("input,textarea")) return;
      const i = PADS.findIndex((p) => p.key === e.key.toUpperCase());
      if (i < 0) return;
      // パッドの節が画面に見えているときだけ受け付ける
      const el = document.querySelector("[data-pads]");
      const r = el?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      hit(i);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("keydown", onKey);
      kit.current?.close();
      kit.current = null;
      pulseState.hype = 0;
    };
    // hit は毎回作り直されるが、中で参照するのは ref だけなので最初のものを使い続けてよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleLoop = () => {
    const k = ensure();
    const L = loop.current;
    L.on = !L.on;
    if (L.on) {
      L.next = k.ctx.currentTime + 0.05;
      L.id = L.next;
      L.step = 0;
    }
    setLoopOn(L.on);
  };

  return (
    <section className="px-[5vw] py-[14vh]" data-pads>
      <p className="font-jp text-[13px] font-bold tracking-[0.25em] text-[#28f7ff]">BEAT PADS — あなたがヘッドライナー</p>
      <h2 className="mt-4 font-jp text-[clamp(30px,4.4vw,64px)] leading-[1.35] font-black">
        叩くと、地形が鳴る。
      </h2>
      <p className="mt-3 max-w-[640px] font-jp text-[15px] leading-[1.9] opacity-75">
        パッドをクリック、またはキーボードの A S D F ／ J K L ; で。ループに合わせて拍どおりに叩くほど、会場が沸きます。メーターが満ちたら DROP。
      </p>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_300px]">
        <div className="grid grid-cols-4 gap-3 max-sm:grid-cols-2">
          {PADS.map((p, i) => {
            const on = (lit[p.v] ?? 0) > 0;
            return (
              <motion.button
                key={p.v}
                onPointerDown={(e) => {
                  e.preventDefault();
                  hit(i);
                }}
                whileTap={{ scale: 0.93 }}
                className="relative flex aspect-square touch-none flex-col justify-between border-2 p-3 text-left select-none"
                style={{
                  borderColor: p.color,
                  background: on ? p.color : "rgba(7,0,15,0.7)",
                  color: on ? "#07000f" : p.color,
                  boxShadow: on ? `0 0 50px ${p.color}` : `inset 0 0 24px ${p.color}33`,
                  transition: "background 0.15s, box-shadow 0.2s, color 0.15s",
                }}
                aria-label={`${p.jp}（${p.key}キー）`}
              >
                <span className="font-mono text-[12px] opacity-70">[{p.key}]</span>
                <span>
                  <span className="block font-syne text-[clamp(16px,1.8vw,24px)] font-extrabold">{p.label}</span>
                  <span className="font-jp text-[11px] opacity-70">{p.jp}</span>
                </span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-col gap-5 border border-white/20 bg-[rgba(7,0,15,0.7)] p-6 backdrop-blur-[10px]">
          <div>
            <p className="flex justify-between font-jp text-[12px] tracking-[0.2em]">
              <span>盛り上がり</span>
              <span className="font-mono text-[#ff2e88]">
                <span ref={hypeNum}>0</span>%
              </span>
            </p>
            <div className="mt-2 h-3 overflow-hidden border border-white/20">
              <span ref={hypeBar} className="block h-full origin-left bg-[linear-gradient(90deg,#28f7ff,#ff2e88)]" style={{ transform: "scaleX(0)" }} />
            </div>
          </div>
          <div className="relative h-10">
            <AnimatePresence>
              {judge && (
                <motion.p
                  key={judge.id}
                  className={`absolute inset-0 font-syne text-[28px] font-extrabold ${judge.t === "PERFECT" ? "text-[#28f7ff]" : "text-[#ffd43b]"}`}
                  initial={{ opacity: 1, y: 8, scale: 1.2 }}
                  animate={{ opacity: 0, y: -12, scale: 1 }}
                  transition={{ duration: 0.6 }}
                >
                  {judge.t}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <button
            onClick={toggleLoop}
            className={`border-2 px-5 py-3 font-jp text-[14px] font-bold tracking-[0.1em] ${loopOn ? "border-[#28f7ff] bg-[#28f7ff] text-[#07000f]" : "border-[#28f7ff] text-[#28f7ff]"}`}
          >
            {loopOn ? "■ ループを止める" : `▶ ${BPM}BPM のループを流す`}
          </button>
          <dl className="grid grid-cols-2 gap-3 font-jp">
            <div>
              <dt className="text-[11px] opacity-60">叩いた回数</dt>
              <dd className="font-mono text-[24px]">{hits}</dd>
            </div>
            <div>
              <dt className="text-[11px] opacity-60">DROP</dt>
              <dd className="font-mono text-[24px] text-[#ff2e88]">{drops}</dd>
            </div>
          </dl>
          <p className="font-jp text-[11px] leading-[1.7] opacity-50">音が出ます。音量にご注意ください。</p>
        </div>
      </div>
    </section>
  );
}
