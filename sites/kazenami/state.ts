// 風速（m/s）。Site のスライダーが書き込み、Scene の風車の回転と波の高さに使う。
export const kazenamiState = { wind: 9 };

/** 定格 12MW の風車1基が、風速 v で出す出力（MW）。カットイン 3m/s、定格 12m/s、カットアウト 25m/s */
export function power(v: number) {
  if (v < 3 || v >= 25) return 0;
  if (v >= 12) return 12;
  return 12 * Math.pow((v - 3) / 9, 3);
}

/** 洋上ウィンドファームの基数 */
export const TURBINES = 48;
