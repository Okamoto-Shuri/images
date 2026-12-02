// 5つの形（球→ノット→波→らせん→銀河）の変形度合い 0〜4。Site 側の ScrollTrigger が書き込み、Scene が毎フレーム読む。
// text は入力された言葉の形（点の数×3 の座標）。textOn が 1 のあいだ、点群はその形へ集まる
export const synapseState = {
  morph: 0,
  text: null as Float32Array | null,
  textOn: 0,
};

/** 言葉を 2D Canvas に描き、塗られた画素から count 個の点を拾って 3D の座標にする */
export function textToPoints(word: string, count: number) {
  const W = 1400;
  const H = 320;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  // next/font のフォント名は書き換えられているので、<html> に載った CSS 変数から読む
  const family = getComputedStyle(document.documentElement).getPropertyValue("--f-jp").trim() || "sans-serif";
  let size = 240;
  g.font = `900 ${size}px ${family}, sans-serif`;
  const w = g.measureText(word).width;
  if (w > W * 0.94) {
    size = Math.floor((size * W * 0.94) / w);
    g.font = `900 ${size}px ${family}, sans-serif`;
  }
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(word, W / 2, H / 2 + size * 0.04);
  const data = g.getImageData(0, 0, W, H).data;
  const pix: number[] = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 140) pix.push(x, y);
  const out = new Float32Array(count * 3);
  const n = pix.length / 2;
  if (!n) return out;
  // 画面上の幅がおよそ 5.8 になるよう縮める
  const scale = 5.8 / W;
  for (let i = 0; i < count; i++) {
    const k = Math.floor(Math.random() * n);
    out[i * 3] = (pix[k * 2] - W / 2) * scale + (Math.random() - 0.5) * 0.01;
    out[i * 3 + 1] = -(pix[k * 2 + 1] - H / 2) * scale;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
  }
  return out;
}
