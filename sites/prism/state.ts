// 分光の節の値。Site が書き、Scene の光線が毎フレーム読む
export const CATEGORIES = [
  { k: "生活費", c: "#4dc9ff" },
  { k: "貯蓄", c: "#7cf5c4" },
  { k: "投資", c: "#8b7bff" },
  { k: "自由", c: "#ff4d6d" },
] as const;

export const prismState = {
  /** 分光の節に入っているほど 1。プリズムが正面を向き、光線が現れる */
  spectrum: 0,
  /** 4つの行き先の割合（%）。合計 100 */
  alloc: [50, 20, 20, 10],
  /** 手取りの月収（円）。入ってくる光の太さになる */
  income: 300000,
  /** 「給料日」を押すと 1 になり、Scene 側で減衰する */
  pulse: 0,
  /** 光線の右端の高さ（画面の上からの割合 0〜1）。Site がラベルを並べるのに使う */
  labelY: [0.3, 0.4, 0.5, 0.6],
};

export function resetPrismState() {
  prismState.spectrum = 0;
  prismState.alloc = [50, 20, 20, 10];
  prismState.income = 300000;
  prismState.pulse = 0;
}
