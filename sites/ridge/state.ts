// 地形の高さとルートの定義。Scene は地形とルートの描画に、Site は標高グラフと距離の計算に同じ関数を使う。

/** 地形の高さ（3D の単位）。いくつかの波と、山頂のふくらみを重ねる */
export function height(x: number, z: number) {
  let h = 1.1 * Math.sin(x * 0.35 + 1) * Math.cos(z * 0.3 - 0.4);
  h += 0.55 * Math.sin(x * 0.8 + z * 0.6);
  h += 0.25 * Math.sin(x * 1.7 - z * 1.3 + 2);
  h += 2.4 * Math.exp(-((x - 1.8) ** 2 + (z + 1.2) ** 2) / 5);
  h += 1.2 * Math.exp(-((x + 4) ** 2 + (z - 3) ** 2) / 4);
  return h;
}

/** 3D の 1 単位 = 4km、高さ 1 = 380m として表示する */
export const KM_PER_UNIT = 4;
export const toMeters = (h: number) => Math.round(260 + h * 380);

export const ROUTES = [
  {
    id: "toge",
    name: "峠ルート",
    en: "Summit",
    level: "上級",
    body: "標高1,300mの峠を越える、ヒルクライムの定番。頂上の展望台からは湖が見下ろせます。",
    points: [
      [-6.5, 5],
      [-4.5, 2.5],
      [-2, 1.5],
      [0, -0.5],
      [1.8, -1.2],
      [3.5, -3],
      [5.5, -4.5],
      [6.8, -6],
    ],
  },
  {
    id: "kohan",
    name: "湖畔ルート",
    en: "Lakeside",
    level: "初級",
    body: "湖のまわりの、ほとんど平らな道。風を切って走る気持ちよさを、初めての人にも。",
    points: [
      [-6.5, -5],
      [-4, -6],
      [-1, -5.8],
      [2, -6.4],
      [5, -5.5],
      [6.8, -3],
      [6.5, 0],
    ],
  },
  {
    id: "rindo",
    name: "林道ルート",
    en: "Forest gravel",
    level: "中級",
    body: "舗装が途切れた先の、砂利の林道。細かなアップダウンを、太めのタイヤで楽しむ。",
    points: [
      [-6.8, -1],
      [-5, 1],
      [-3.5, 4],
      [-1, 5.5],
      [1.5, 4],
      [3, 5.8],
      [5.5, 4.5],
      [6.8, 6],
    ],
  },
] as const;

/** ルートを等間隔に samples 点に分け、距離（km）と標高（m）の列を返す */
export function profile(route: number, samples = 120) {
  const pts = ROUTES[route].points;
  // Catmull-Rom で制御点のあいだをなめらかにつなぐ（Scene の曲線と同じ形になるよう、単純な一様パラメータで）
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const raw: [number, number][] = [];
  const n = pts.length - 1;
  for (let i = 0; i <= samples * 4; i++) {
    const u = (i / (samples * 4)) * n;
    const k = Math.min(n - 1, Math.floor(u));
    const t = u - k;
    const p = (j: number) => pts[Math.max(0, Math.min(n, j))];
    raw.push([cr(p(k - 1)[0], p(k)[0], p(k + 1)[0], p(k + 2)[0], t), cr(p(k - 1)[1], p(k)[1], p(k + 1)[1], p(k + 2)[1], t)]);
  }
  let dist = 0;
  const out: { x: number; z: number; km: number; m: number }[] = [];
  raw.forEach(([x, z], i) => {
    if (i > 0) dist += Math.hypot(x - raw[i - 1][0], z - raw[i - 1][1]);
    if (i % 4 === 0) out.push({ x, z, km: dist * KM_PER_UNIT, m: toMeters(height(x, z)) });
  });
  return out;
}

/** progress: ルートを描き進めた割合 0〜1、route: 選ばれているルート */
export const ridgeState = { progress: 0, route: 0 };
