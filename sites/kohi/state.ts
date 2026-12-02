import * as THREE from "three";

// 焙煎体験の値。Site（Roaster）が書き、Scene の豆が毎フレーム読む
export const kohiState = {
  /** 焙煎の進み具合 0〜1 超。豆の色になる。体験を始めるまでは中深煎りの色 */
  dev: 0.62,
  /** 火力 0〜1。豆の回転が速くなる */
  heat: 0,
  /** ハゼ（豆がはじける）の強さ 0〜1。豆が小さく跳ねる */
  crack: 0,
};

export function resetKohiState() {
  kohiState.dev = 0.62;
  kohiState.heat = 0;
  kohiState.crack = 0;
}

// 焙煎の進み具合ごとの豆の色（生豆の緑 → 黄 → シナモン → 茶 → こげ茶 → 黒）
const STOPS: [number, string][] = [
  [0, "#8c9352"],
  [0.15, "#c9a861"],
  [0.35, "#a8693a"],
  [0.55, "#7a4522"],
  [0.75, "#3e2112"],
  [1, "#150b06"],
];
const ca = new THREE.Color();
const cb = new THREE.Color();

export function roastColor(dev: number, out: THREE.Color) {
  const d = Math.min(Math.max(dev, 0), 1);
  for (let i = 1; i < STOPS.length; i++) {
    if (d <= STOPS[i][0]) {
      const t = (d - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0]);
      return out.copy(ca.set(STOPS[i - 1][1])).lerp(cb.set(STOPS[i][1]), t);
    }
  }
  return out.set(STOPS[STOPS.length - 1][1]);
}
