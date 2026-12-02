// 8ビット風の効果音。矩形波を短く鳴らすだけの、小さな音源

let ctx: AudioContext | null = null;
export const sound = { on: true };

function tone(notes: [number, number][], type: OscillatorType = "square", vol = 0.05) {
  if (!sound.on || typeof window === "undefined") return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  let t = ctx.currentTime + 0.01;
  for (const [f, d] of notes) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + d + 0.02);
    t += d * 0.92;
  }
}

export const sfx = {
  coin: () => tone([[988, 0.07], [1319, 0.22]]),
  buzz: () => tone([[130, 0.12], [98, 0.3]], "sawtooth", 0.04),
  blip: () => tone([[660, 0.04]], "square", 0.03),
  talk: () => tone([[420 + Math.random() * 220, 0.03]], "square", 0.02),
  atari: () => tone([[523, 0.08], [659, 0.08], [784, 0.08], [1047, 0.08], [784, 0.08], [1319, 0.36]]),
  step: () => tone([[180, 0.025]], "triangle", 0.03),
  pay: () => tone([[784, 0.06], [988, 0.06], [1175, 0.06], [1568, 0.2]]),
};
