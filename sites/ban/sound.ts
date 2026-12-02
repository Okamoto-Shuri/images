// 試聴の音。レコードごとに、ジャンルに合わせた4小節のループを OfflineAudioContext で合成しておき、
// 盤の回転の速さに合わせて playbackRate を変えて鳴らす（手で止めると音程が下がり、45回転にすると速く高くなる）。
import type { Genre, Rec } from "./records";

/** Vinyl が書き、sound が読む盤の回転（rad/s）。つかんでいるときは grab */
export const spin = { angle: 0, vel: 0, grab: false, last: 0 };
/** 33⅓回転のときの角速度 */
export const NOMINAL = (33.3 / 60) * Math.PI * 2;

const SR = 44100;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

type Style = { bpm: number; swing: number; chords: number[][]; drums: boolean; wave: OscillatorType; dist: boolean; lead: number[] };
// 和音はルートからの半音。1小節に1つ
const STYLES: Record<Genre, Style> = {
  JAZZ: { bpm: 126, swing: 0.3, chords: [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 13, 16, 19]], drums: true, wave: "triangle", dist: false, lead: [0, 2, 4, 7, 9, 11] },
  SOUL: { bpm: 94, swing: 0.15, chords: [[9, 12, 16, 19], [2, 6, 9, 16], [9, 12, 16, 19], [2, 6, 9, 16]], drums: true, wave: "triangle", dist: false, lead: [0, 3, 5, 7, 10] },
  "CITY POP": { bpm: 112, swing: 0, chords: [[5, 9, 12, 16], [4, 8, 11, 14], [9, 12, 16, 19], [7, 10, 14, 17]], drums: true, wave: "sine", dist: false, lead: [0, 2, 4, 7, 9] },
  AMBIENT: { bpm: 66, swing: 0, chords: [[0, 4, 7, 14], [9, 12, 16, 23], [5, 9, 12, 19], [7, 11, 14, 21]], drums: false, wave: "sine", dist: false, lead: [0, 2, 4, 7, 9] },
  ROCK: { bpm: 132, swing: 0, chords: [[4, 11, 16], [7, 14, 19], [9, 16, 21], [0, 7, 12]], drums: true, wave: "sawtooth", dist: true, lead: [0, 3, 5, 7, 10] },
};

/** レコードの id から決まる乱数 */
function rng(seed: string) {
  let s = [...seed].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) & 0x7fffffff;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

async function render(rec: Rec) {
  const st = STYLES[rec.genre];
  const rand = rng(rec.id);
  const root = 45 + Math.floor(rand() * 7); // A2〜D#3 のどこか
  const beat = 60 / st.bpm;
  const bar = beat * 4;
  const len = bar * 4;
  const ctx = new OfflineAudioContext(2, Math.ceil(len * SR), SR);

  const out = ctx.createBiquadFilter();
  out.type = "lowpass";
  out.frequency.value = rec.genre === "ROCK" ? 5200 : 4200;
  const master = ctx.createGain();
  master.gain.value = 0.55;
  out.connect(master).connect(ctx.destination);

  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(x * 4);
  }
  shaper.curve = curve;
  shaper.connect(out);

  const noise = ctx.createBuffer(1, SR, SR);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < SR; i++) nd[i] = Math.random() * 2 - 1;

  const tone = (freq: number, t: number, dur: number, gain: number, type: OscillatorType, dest: AudioNode = out, attack = 0.01) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const hit = (t: number, hp: number, dur: number, gain: number) => {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = hp;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(out);
    n.start(t, rand() * 0.5);
    n.stop(t + dur + 0.02);
  };
  const kick = (t: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.4);
  };
  // 8分の裏拍をスウィングで遅らせる
  const at = (b: number, eighth = 0) => b * beat + (eighth ? beat * (0.5 + st.swing * 0.33) : 0);

  st.chords.forEach((ch, i) => {
    const t0 = i * bar;
    // 和音
    if (rec.genre === "AMBIENT") ch.forEach((n) => tone(mtof(root + 12 + n), t0, bar * 1.1, 0.07, "sine", out, 0.8));
    else if (rec.genre === "ROCK") [0, 1, 2, 3].forEach((b) => ch.forEach((n) => tone(mtof(root + n), t0 + at(b), beat * 0.9, 0.05, "sawtooth", shaper)));
    else [0, 1.5, 2.5].forEach((b) => ch.forEach((n) => tone(mtof(root + 12 + n), t0 + b * beat, beat * 1.2, 0.045, st.wave)));
    // ベース
    const bassRoot = root - 12 + ch[0];
    if (rec.genre === "JAZZ") [0, 1, 2, 3].forEach((b) => tone(mtof(bassRoot + [0, 4, 7, 5][b]), t0 + at(b), beat * 0.9, 0.3, "triangle"));
    else if (rec.genre === "AMBIENT") tone(mtof(bassRoot), t0, bar, 0.15, "sine", out, 0.5);
    else [0, 1.5, 2, 3].forEach((b, k) => tone(mtof(bassRoot + (k === 2 ? 12 : 0)), t0 + b * beat, beat * 0.6, 0.3, "triangle"));
    // ドラム
    if (st.drums) {
      for (let b = 0; b < 4; b++) {
        if (rec.genre === "JAZZ") {
          hit(t0 + at(b), 6000, 0.12, 0.12);
          if (b % 2) hit(t0 + at(b, 1), 6000, 0.08, 0.09);
          if (b === 3 && i % 2) hit(t0 + at(b), 1800, 0.12, 0.12);
        } else {
          if (b % 2 === 0) kick(t0 + at(b));
          if (b % 2 === 1) hit(t0 + at(b), 1500, 0.18, 0.35);
          hit(t0 + at(b), 7000, 0.04, 0.1);
          hit(t0 + at(b, 1), 7000, 0.04, 0.08);
        }
      }
      if (rec.genre !== "JAZZ" && rand() < 0.5) kick(t0 + at(2, 1));
    }
    // 旋律：音階からひろって、小節の中で3〜5音
    const n = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const b = Math.floor(rand() * 8) / 2;
      const note = root + 24 + st.lead[Math.floor(rand() * st.lead.length)];
      tone(mtof(note), t0 + b * beat, beat * (rec.genre === "AMBIENT" ? 2 : 0.8), rec.genre === "AMBIENT" ? 0.05 : 0.08, rec.genre === "ROCK" ? "square" : "sine", out, rec.genre === "AMBIENT" ? 0.3 : 0.01);
    }
  });
  return ctx.startRendering();
}

/** 盤のチリノイズ。状態が悪いほど多い */
function crackle(ctx: BaseAudioContext, grade: Rec["grade"]) {
  const amount = { M: 0.15, NM: 0.35, "VG+": 0.7, VG: 1.3 }[grade];
  const len = SR * 3;
  const buf = ctx.createBuffer(1, len, SR);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = (Math.random() * 2 - 1) * 0.006 * amount;
    if (Math.random() < 0.0004 * amount) {
      const a = (Math.random() * 0.25 + 0.05) * amount;
      for (let k = 0; k < 30 && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / 6);
    }
  }
  return buf;
}

const cache = new Map<string, Promise<AudioBuffer>>();

/** 試聴のプレーヤー。start で鳴らし始め、update を毎フレーム呼ぶと回転に合わせて音程が変わる */
export class Listener {
  ctx: AudioContext | null = null;
  private music: AudioBufferSourceNode | null = null;
  private noise: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private id = "";

  async start(rec: Rec) {
    this.ctx ??= new AudioContext();
    const ctx = this.ctx;
    await ctx.resume();
    this.stop();
    this.id = rec.id;
    if (!cache.has(rec.id)) cache.set(rec.id, render(rec));
    const buf = await cache.get(rec.id)!;
    if (this.id !== rec.id) return;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(ctx.destination);
    const m = ctx.createBufferSource();
    m.buffer = buf;
    m.loop = true;
    const n = ctx.createBufferSource();
    n.buffer = crackle(ctx, rec.grade);
    n.loop = true;
    m.connect(g);
    n.connect(g);
    m.start();
    n.start();
    Object.assign(this, { music: m, noise: n, gain: g });
  }

  /** 回転の速さ（33⅓回転を1とする）に合わせて、速さと音量を変える */
  update() {
    if (!this.ctx || !this.music || !this.gain) return;
    const rate = Math.min(3, Math.abs(spin.vel) / NOMINAL);
    const t = this.ctx.currentTime;
    this.music.playbackRate.setTargetAtTime(Math.max(0.01, rate), t, 0.03);
    this.noise!.playbackRate.setTargetAtTime(Math.max(0.01, rate), t, 0.03);
    // ほとんど止まっているときは、音も消える
    this.gain.gain.setTargetAtTime(Math.min(1, rate * 1.5) * 0.9, t, 0.05);
  }

  stop() {
    this.id = "";
    const g = this.gain;
    if (g && this.ctx) g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    const m = this.music;
    const n = this.noise;
    window.setTimeout(() => {
      m?.stop();
      n?.stop();
      g?.disconnect();
    }, 300);
    this.music = this.noise = this.gain = null;
  }

  close() {
    this.stop();
    this.ctx?.close();
    this.ctx = null;
  }
}
