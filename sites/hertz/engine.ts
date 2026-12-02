// HZ-16 の音源。WebAudio だけで、キック・スネア・ハイハット・ベースを合成する。
// 再生はよくある「先読みスケジューラ」：25ms ごとに、0.12 秒先までの音を AudioContext の時刻で予約する。

export type Track = "kick" | "snare" | "hat" | "bass";
export const TRACKS: { key: Track; name: string; color: string }[] = [
  { key: "kick", name: "KICK", color: "#ff5b3a" },
  { key: "snare", name: "SNARE", color: "#ffd23a" },
  { key: "hat", name: "HAT", color: "#5ef0c8" },
  { key: "bass", name: "BASS", color: "#8f7bff" },
];
export const STEPS = 16;

export type Pattern = Record<Track, boolean[]>;
const row = (s: string) => s.split("").map((c) => c === "x");

export type Preset = { name: string; bpm: number; swing: number; pattern: Pattern; notes: number[] };
// notes はベースの音程（ルートからの半音数）。ステップごとに決まっている
export const PRESETS: Preset[] = [
  {
    name: "HOUSE",
    bpm: 122,
    swing: 0.08,
    pattern: { kick: row("x...x...x...x..."), snare: row("....x.......x..."), hat: row("..x...x...x...xx"), bass: row("x..x..x...x..x.x") },
    notes: [0, 0, 0, 12, 0, 0, 10, 0, 0, 0, 7, 0, 0, 12, 0, 10],
  },
  {
    name: "TECHNO",
    bpm: 132,
    swing: 0,
    pattern: { kick: row("x...x...x...x..."), snare: row("........x......."), hat: row("x.x.x.x.x.x.x.x."), bass: row(".xx..xx..xx..xx.") },
    notes: [0, 0, 12, 0, 0, 0, 12, 0, 0, 3, 15, 0, 0, 3, 15, 0],
  },
  {
    name: "BROKEN",
    bpm: 94,
    swing: 0.22,
    pattern: { kick: row("x.....x...x....."), snare: row("....x.......x..x"), hat: row("x.xxx.x.x.xxx.x."), bass: row("x.....x.x...x...") },
    notes: [0, 0, 0, 0, 0, 0, 7, 0, 5, 0, 0, 0, 3, 0, 0, 0],
  },
];

export type Params = { cutoff: number; reso: number; decay: number; space: number; bpm: number; swing: number };

const ROOT = 33; // A1
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class Engine {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  /** 周波数特性を描くためだけのフィルタ（音は通さない） */
  probe: BiquadFilterNode | null = null;
  private bus!: GainNode;
  private delayIn!: GainNode;
  private delay!: DelayNode;
  private feedback!: GainNode;
  private wet!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private nextTime = 0;
  private nextStep = 0;
  /** 予約済みの音（Scene と UI が、時刻に合わせて光らせるのに使う） */
  private hits: { track: Track | "step"; step: number; time: number }[] = [];

  params: Params = { cutoff: 900, reso: 9, decay: 0.28, space: 0.3, bpm: 122, swing: 0.08 };
  pattern: Pattern = structuredClone(PRESETS[0].pattern);
  notes = [...PRESETS[0].notes];
  playing = false;

  private ensure() {
    if (this.ctx) return this.ctx;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    const master = ctx.createGain();
    master.gain.value = 0.8;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.72;
    this.bus = ctx.createGain();
    this.bus.connect(comp).connect(master).connect(this.analyser).connect(ctx.destination);

    // 付点8分のディレイ。ベースとスネアの一部を送る
    this.delayIn = ctx.createGain();
    this.delay = ctx.createDelay(2);
    this.feedback = ctx.createGain();
    this.wet = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2600;
    this.delayIn.connect(this.delay);
    this.delay.connect(tone).connect(this.feedback).connect(this.delay);
    this.delay.connect(this.wet).connect(this.bus);

    this.probe = ctx.createBiquadFilter();
    this.probe.type = "lowpass";

    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
    return ctx;
  }

  /** つまみの値を、ディレイと確認用フィルタに反映する */
  apply() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.delay.delayTime.setTargetAtTime((60 / this.params.bpm) * 0.75, t, 0.05);
    this.feedback.gain.setTargetAtTime(0.25 + this.params.space * 0.35, t, 0.05);
    this.wet.gain.setTargetAtTime(this.params.space * 0.9, t, 0.05);
    this.probe!.frequency.value = this.params.cutoff;
    this.probe!.Q.value = this.params.reso;
  }

  set<K extends keyof Params>(k: K, v: Params[K]) {
    this.params[k] = v;
    this.apply();
  }

  async start() {
    const ctx = this.ensure();
    await ctx.resume();
    if (this.playing) return;
    this.playing = true;
    this.nextStep = 0;
    this.nextTime = ctx.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop() {
    this.playing = false;
    window.clearInterval(this.timer);
    this.hits = [];
  }

  private schedule() {
    const ctx = this.ctx!;
    while (this.nextTime < ctx.currentTime + 0.12) {
      const s = this.nextStep;
      const t = this.nextTime;
      if (this.pattern.kick[s]) this.kick(t);
      if (this.pattern.snare[s]) this.snare(t);
      if (this.pattern.hat[s]) this.hat(t, s % 4 === 2);
      if (this.pattern.bass[s]) this.bass(t, this.notes[s]);
      this.hits.push({ track: "step", step: s, time: t });
      (["kick", "snare", "hat", "bass"] as Track[]).forEach((k) => this.pattern[k][s] && this.hits.push({ track: k, step: s, time: t }));
      // 16分音符。スウィングは裏拍を遅らせる
      const dur = 60 / this.params.bpm / 4;
      this.nextTime += dur * (s % 2 === 0 ? 1 + this.params.swing : 1 - this.params.swing);
      this.nextStep = (s + 1) % STEPS;
    }
    const old = ctx.currentTime - 1;
    this.hits = this.hits.filter((h) => h.time > old);
  }

  /** いま鳴っているステップ（再生していなければ -1） */
  currentStep() {
    if (!this.ctx || !this.playing) return -1;
    const now = this.ctx.currentTime;
    let step = -1;
    let best = -Infinity;
    for (const h of this.hits) if (h.track === "step" && h.time <= now && h.time > best) ((best = h.time), (step = h.step));
    return step;
  }

  /** 最後にそのトラックが鳴ってからの経過で、1 → 0 に減衰する値 */
  envelope(track: Track, rate = 8) {
    if (!this.ctx) return 0;
    const now = this.ctx.currentTime;
    let last = -Infinity;
    for (const h of this.hits) if (h.track === track && h.time <= now && h.time > last) last = h.time;
    return last === -Infinity ? 0 : Math.exp(-(now - last) * rate);
  }

  /* ---------- 音色 ---------- */

  kick(t: number) {
    const ctx = this.ensure();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(1.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.52);
  }

  snare(t: number) {
    const ctx = this.ensure();
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    n.connect(hp).connect(g).connect(this.bus);
    g.connect(this.delayIn);
    n.start(t);
    n.stop(t + 0.22);
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(og).connect(this.bus);
    o.start(t);
    o.stop(t + 0.12);
  }

  hat(t: number, open = false) {
    const ctx = this.ensure();
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7500;
    const g = ctx.createGain();
    const len = open ? 0.18 : 0.045;
    g.gain.setValueAtTime(open ? 0.22 : 0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(hp).connect(g).connect(this.bus);
    n.start(t, Math.random() * 0.5);
    n.stop(t + len + 0.02);
  }

  /** のこぎり波と1オクターブ下の矩形波を、レゾナンスの効いたローパスに通す */
  bass(t: number, semi: number) {
    const ctx = this.ensure();
    const { cutoff, reso, decay } = this.params;
    const f = mtof(ROOT + 12 + semi);
    const saw = ctx.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.value = f;
    const sub = ctx.createOscillator();
    sub.type = "square";
    sub.frequency.value = f / 2;
    const subG = ctx.createGain();
    subG.gain.value = 0.35;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = reso;
    lp.frequency.setValueAtTime(Math.min(16000, cutoff * 4), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(60, cutoff * 0.6), t + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay + 0.12);
    saw.connect(lp);
    sub.connect(subG).connect(lp);
    lp.connect(g).connect(this.bus);
    g.connect(this.delayIn);
    saw.start(t);
    sub.start(t);
    saw.stop(t + decay + 0.15);
    sub.stop(t + decay + 0.15);
  }

  /** 渡したドラムのパターンを、いまから loops 回だけ鳴らす（耳コピ用。シーケンサーとは別に鳴る）。先頭の時刻と1ステップの長さを返す */
  async preview(p: Partial<Pattern>, bpm: number, loops = 2) {
    const ctx = this.ensure();
    await ctx.resume();
    const dur = 60 / bpm / 4;
    const t0 = ctx.currentTime + 0.08;
    for (let l = 0; l < loops; l++)
      for (let s = 0; s < STEPS; s++) {
        const t = t0 + (l * STEPS + s) * dur;
        if (p.kick?.[s]) this.kick(t);
        if (p.snare?.[s]) this.snare(t);
        if (p.hat?.[s]) this.hat(t);
        (["kick", "snare", "hat"] as Track[]).forEach((k) => p[k]?.[s] && this.hits.push({ track: k, step: s, time: t }));
      }
    return { t0, dur };
  }

  /** AudioContext の現在時刻（まだ作っていなければ 0） */
  now() {
    return this.ctx?.currentTime ?? 0;
  }

  /** 鍵盤から、いますぐ鳴らす */
  async live(track: Track, semi = 0) {
    const ctx = this.ensure();
    await ctx.resume();
    const t = ctx.currentTime + 0.005;
    if (track === "bass") this.bass(t, semi);
    else if (track === "kick") this.kick(t);
    else if (track === "snare") this.snare(t);
    else this.hat(t);
    this.hits.push({ track, step: -1, time: t });
  }
}

export const engine = new Engine();
