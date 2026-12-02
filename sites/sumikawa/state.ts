// Site が書き込み、Scene が毎フレーム読む（level などは Scene が書き、Site の表示が読む）。

/** 液面の高さ（猪口の内側の底が BOTTOM、縁いっぱいが FULL、表面張力で盛り上がる上限が CAP）。升の液面の上限が MASU_MAX */
export const BOTTOM = 0.13;
export const FULL = 1.0;
export const CAP = 1.035;
export const MASU_MAX = 0.55;

export const sakeState = {
  /** しずくを落とした回数（増えるたびに Scene が1滴落とす） */
  drops: 0,
  /** 酒の色味 0 淡麗〜1 熟成 */
  tint: 0.2,
  /** 長押しで注いでいる */
  holding: false,
  /** 自動で注ぐときの目標（猪口の液面 + 升の液面）。0 なら自動では注がない */
  target: 0,
  /** 飲み干した回数 */
  drinks: 0,
  gold: false,
  // ここから下は Scene が書く
  level: BOTTOM,
  masu: 0,
  pouring: false,
  spilledAt: -1e9,
};

export function dropSake() {
  sakeState.drops++;
}

export function pourTo(v: number) {
  sakeState.target = v;
}

export function drink() {
  sakeState.drinks++;
}

export function toggleGold() {
  return (sakeState.gold = !sakeState.gold);
}
