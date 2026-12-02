export const GRID = 36;

// 「光の設計室」の節の値。Site が書き、Scene が毎フレーム読む
export const monolithState = {
  /** 光の設計室の節に入っているほど 1。都市の波が止まり、カメラが模型に寄る */
  study: 0,
  /** 時刻（5〜19時） */
  hour: 15,
  /** 太陽の赤緯（度）。夏至 23.4 / 春分 0 / 冬至 -23.4 */
  decl: 0,
  /** クリックで建て増しした高さ（区画ごと） */
  extra: new Float32Array(GRID * GRID),
  /** extra を書き換えたら増やす。Scene はこれを見て色を塗り直す */
  version: 0,
};

export function resetMonolithState() {
  monolithState.study = 0;
  monolithState.hour = 15;
  monolithState.decl = 0;
  monolithState.extra.fill(0);
  monolithState.version++;
}

const LAT = (35.7 * Math.PI) / 180;

/** 東京の緯度での太陽の高度と方位（どちらもラジアン。方位は南から西回りが正） */
export function sunPosition(hour: number, declDeg: number) {
  const d = (declDeg * Math.PI) / 180;
  const h = ((hour - 12) * 15 * Math.PI) / 180;
  const alt = Math.asin(Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(h));
  const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(LAT) - Math.tan(d) * Math.cos(LAT));
  return { alt, az };
}
