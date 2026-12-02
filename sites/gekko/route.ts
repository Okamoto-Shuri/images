// 地図は 1000×600 の座標。本州の形はおおまかな手描き。
export type Pt = [number, number];

export const HONSHU: Pt[] = [
  [150, 250],
  [200, 236],
  [260, 240],
  [330, 226],
  [400, 214],
  [460, 200],
  [500, 188],
  [540, 168],
  [580, 150],
  [620, 128],
  [660, 108],
  [700, 92],
  [740, 80],
  [780, 68],
  [830, 58],
  [880, 40],
  [900, -20],
  [980, -20],
  [960, 120],
  [935, 200],
  [905, 262],
  [872, 302],
  [852, 330],
  [838, 348],
  [818, 362],
  [796, 372],
  [780, 398],
  [765, 372],
  [732, 386],
  [690, 396],
  [650, 402],
  [620, 396],
  [590, 392],
  [566, 402],
  [546, 440],
  [514, 452],
  [498, 422],
  [484, 384],
  [470, 366],
  [440, 370],
  [400, 376],
  [360, 381],
  [320, 386],
  [282, 382],
  [222, 344],
  [164, 322],
  [132, 300],
  [140, 270],
];
export const SHIKOKU: Pt[] = [
  [330, 412],
  [380, 402],
  [430, 406],
  [470, 420],
  [462, 452],
  [402, 468],
  [342, 462],
  [312, 442],
];
export const KYUSHU: Pt[] = [
  [84, 332],
  [134, 342],
  [146, 402],
  [112, 474],
  [62, 486],
  [40, 404],
];

/** 線路の通る点（東京 → 出雲） */
export const ROUTE: Pt[] = [
  [830, 346],
  [812, 357],
  [790, 364],
  [770, 369],
  [735, 379],
  [690, 386],
  [640, 392],
  [605, 366],
  [560, 350],
  [525, 341],
  [492, 357],
  [440, 361],
  [405, 363],
  [365, 367],
  [345, 340],
  [330, 318],
  [290, 285],
  [255, 263],
  [215, 259],
  [180, 263],
];

export type Theme = [city: number, mountain: number, water: number, dawn: number];

export type Station = {
  name: string;
  en: string;
  at: Pt;
  /** 21:00 からの経過（分） */
  min: number;
  stop: "発" | "着" | "停車" | "通過";
  theme: Theme;
  side: string;
  body: string;
  extra: [string, string];
};

export const STATIONS: Station[] = [
  {
    name: "東京",
    en: "TOKYO",
    at: [830, 346],
    min: 30,
    stop: "発",
    theme: [1, 0, 0, 0],
    side: "右",
    body: "銀座の灯りを背に、10両の寝台列車がゆっくり動き出します。ラウンジカーでは、発車に合わせて乾杯を。",
    extra: ["ウェルカムドリンク", "静岡の緑茶ハイ"],
  },
  {
    name: "熱海",
    en: "ATAMI",
    at: [770, 369],
    min: 108,
    stop: "停車",
    theme: [0.2, 1, 0, 0],
    side: "右",
    body: "温泉街の灯りの向こうに、月に照らされた富士山の影。ここから先は、車内の照明を落とします。",
    extra: ["停車時間", "8分 · ホームで足湯"],
  },
  {
    name: "浜名湖",
    en: "HAMANAKO",
    at: [640, 392],
    min: 190,
    stop: "通過",
    theme: [0, 0.2, 1, 0],
    side: "左",
    body: "湖の上を渡る長い鉄橋。窓の下の水面に、月がまっすぐ映ります。",
    extra: ["通過時刻", "0:10ごろ"],
  },
  {
    name: "京都",
    en: "KYOTO",
    at: [525, 341],
    min: 305,
    stop: "通過",
    theme: [0.8, 0.3, 0, 0],
    side: "右",
    body: "寝静まった古都を、速度を落として通り抜けます。塔の影が一瞬だけ、窓をよぎります。",
    extra: ["通過時刻", "2:05ごろ"],
  },
  {
    name: "尾道",
    en: "ONOMICHI",
    at: [365, 367],
    min: 495,
    stop: "停車",
    theme: [0.1, 0.2, 1, 0.45],
    side: "左",
    body: "瀬戸内の島々が、夜明け前の青の中に浮かんできます。ここで朝食の弁当を積み込みます。",
    extra: ["朝ごはん", "瀬戸内の穴子めし"],
  },
  {
    name: "出雲",
    en: "IZUMO",
    at: [180, 263],
    min: 610,
    stop: "着",
    theme: [0, 0.4, 0.3, 1],
    side: "左",
    body: "宍道湖を朝日が照らすなか、終点の出雲に着きます。大社までは、バスで25分です。",
    extra: ["到着", "7:10 · 約9時間40分の旅"],
  },
];

export const clock = (min: number) => {
  const m = Math.round(21 * 60 + min) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** 客室。空き状況は日付から決まる疑似乱数 */
export const ROOMS = [
  { key: "single", name: "シングル", price: 38000, body: "ひとりで、窓を独り占め。ベッドから寝転んだまま、車窓が見えます。" },
  { key: "twin", name: "ツイン", price: 62000, body: "向かい合わせのベッドと、小さなテーブル。ふたりで夜更かしを。" },
  { key: "suite", name: "スイート", price: 128000, body: "最後尾の1室だけ。後ろへ流れていく線路を、大きな窓から眺められます。" },
] as const;

export function seats(day: number, room: string) {
  let s = day * 97 + room.length * 13;
  s = (s * 1103515245 + 12345) & 0x7fffffff;
  const max = room === "suite" ? 1 : room === "twin" ? 8 : 12;
  return (s >>> 8) % (max + 1);
}

/** 点の列を、なめらかな SVG パスにする（Catmull-Rom を 3 次ベジェに直す） */
export function smooth(pts: Pt[]) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** 街の明かり。大きな街ほど多く、シード付きの乱数で散らす */
export const LIGHTS: { x: number; y: number; r: number }[] = (() => {
  let s = 11;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 4294967296);
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
  const towns: [number, number, number][] = [
    [830, 346, 90],
    [812, 357, 40],
    [605, 366, 60],
    [525, 341, 45],
    [492, 357, 80],
    [440, 361, 25],
    [405, 363, 25],
    [365, 367, 15],
    [735, 379, 20],
    [770, 369, 12],
    [255, 263, 12],
    [215, 259, 12],
    [180, 263, 10],
    [640, 392, 12],
    [560, 350, 10],
    [700, 200, 15],
    [820, 200, 20],
  ];
  const out: { x: number; y: number; r: number }[] = [];
  towns.forEach(([x, y, n]) => {
    const spread = 4 + Math.sqrt(n) * 1.6;
    for (let i = 0; i < n; i++) out.push({ x: x + gauss() * spread, y: y + gauss() * spread * 0.7, r: 0.35 + rand() * 0.7 });
  });
  return out;
})();
