// 地図の元データ。座標は 2000×1400 の地図の上の px。
// 家並みや木はシード付きの乱数で決める（サーバーとブラウザで同じ絵になるように）。

export const MAP_W = 2000;
export const MAP_H = 1400;

export type Pt = [number, number];
export type Cat = "food" | "cafe" | "craft" | "see";

export const CATS: { key: Cat | "all"; name: string; color: string }[] = [
  { key: "all", name: "すべて", color: "#3b2f22" },
  { key: "food", name: "食べ歩き", color: "#d9573b" },
  { key: "cafe", name: "喫茶・甘味", color: "#b8862f" },
  { key: "craft", name: "手しごと", color: "#3f7a6a" },
  { key: "see", name: "みどころ", color: "#5b62a8" },
];

export type Shop = { id: string; name: string; cat: Cat; x: number; y: number; open: number; close: number; body: string; pick: string };

export const SHOPS: Shop[] = [
  {
    id: "niku",
    name: "肉のたかはし",
    cat: "food",
    x: 470,
    y: 1112,
    open: 10,
    close: 19,
    body: "揚げたてのメンチカツを、紙に包んで手渡し。夕方は行列ができます。",
    pick: "メンチカツ ¥250",
  },
  {
    id: "taiyaki",
    name: "鯛焼き なみへい",
    cat: "food",
    x: 760,
    y: 1082,
    open: 10.5,
    close: 18,
    body: "一丁焼きの鯛焼き。しっぽの先まで、あんこが詰まっています。",
    pick: "鯛焼き ¥220",
  },
  {
    id: "tori",
    name: "焼き鳥 とり正",
    cat: "food",
    x: 1180,
    y: 1052,
    open: 16,
    close: 22,
    body: "店先の炭火で焼く焼き鳥。持ち帰りの皮とつくねが人気です。",
    pick: "つくね ¥180",
  },
  {
    id: "tomoshibi",
    name: "酒場 ともしび",
    cat: "food",
    x: 1430,
    y: 690,
    open: 17,
    close: 23,
    body: "銭湯帰りの常連が集まる、カウンター8席の酒場。",
    pick: "おでん盛り ¥880",
  },
  {
    id: "coffee",
    name: "夕やけ珈琲",
    cat: "cafe",
    x: 330,
    y: 1060,
    open: 8,
    close: 18,
    body: "駅前の小さな焙煎所。朝いちばんに、深煎りの香りが通りに流れます。",
    pick: "ネルドリップ ¥550",
  },
  {
    id: "botan",
    name: "喫茶 ボタン",
    cat: "cafe",
    x: 980,
    y: 1120,
    open: 11,
    close: 21,
    body: "創業昭和41年。固めのプリンと、赤いビロードの椅子。",
    pick: "プリン ¥480",
  },
  {
    id: "suzume",
    name: "甘味処 すずめ",
    cat: "cafe",
    x: 1330,
    y: 1010,
    open: 11,
    close: 17.5,
    body: "夏はかき氷、冬はおしるこ。坂を上る前のひと休みに。",
    pick: "白玉あんみつ ¥720",
  },
  {
    id: "someya",
    name: "手ぬぐい 染や",
    cat: "craft",
    x: 620,
    y: 1140,
    open: 11,
    close: 19,
    body: "注染で染めた手ぬぐい。季節の柄が、月に2回入れ替わります。",
    pick: "手ぬぐい ¥1,320",
  },
  {
    id: "take",
    name: "竹細工 たけ吉",
    cat: "craft",
    x: 690,
    y: 640,
    open: 10,
    close: 17,
    body: "へび道の途中にある竹細工の工房。ざるを編むところを見られます。",
    pick: "盛りかご ¥3,300",
  },
  {
    id: "hotaru",
    name: "古書 ほたる堂",
    cat: "craft",
    x: 1080,
    y: 760,
    open: 12,
    close: 20,
    body: "詩集と写真集が多い古本屋。奥の棚は、猫の本だけで一面です。",
    pick: "文庫 ¥100〜",
  },
  {
    id: "mike",
    name: "猫雑貨 みけ",
    cat: "craft",
    x: 880,
    y: 1050,
    open: 10,
    close: 18,
    body: "町の猫をモデルにした、手ぬぐいや豆皿の店。",
    pick: "豆皿 ¥1,100",
  },
  {
    id: "yu",
    name: "銭湯 ねづみ湯",
    cat: "see",
    x: 1380,
    y: 600,
    open: 15,
    close: 24,
    body: "富士山ではなく、夕やけ坂のペンキ絵がある銭湯。",
    pick: "入浴 ¥520",
  },
  {
    id: "temple",
    name: "光雲寺",
    cat: "see",
    x: 1120,
    y: 420,
    open: 9,
    close: 16.5,
    body: "境内のしだれ桜と、苔むした石段。お寺の猫が、たいてい本堂で寝ています。",
    pick: "拝観 無料",
  },
  {
    id: "dandan",
    name: "夕やけ坂の石段",
    cat: "see",
    x: 1560,
    y: 930,
    open: 0,
    close: 24,
    body: "36段の石段。上から見下ろす商店街に、夕日がまっすぐ差し込みます。",
    pick: "おすすめは 17時ごろ",
  },
];

/* ---------- 道 ---------- */

// へび道：昔の川の跡なので、くねくね曲がっている
const snake: Pt[] = Array.from({ length: 24 }, (_, i) => {
  const t = i / 23;
  return [620 + Math.sin(t * Math.PI * 4) * 70 + t * 60, 1090 - t * 800];
});

export const ROADS: { id: string; pts: Pt[]; w: number; name?: string }[] = [
  {
    id: "main",
    name: "夕やけ坂通り",
    w: 46,
    pts: [
      [150, 1100],
      [500, 1090],
      [900, 1085],
      [1250, 1040],
      [1500, 980],
    ],
  },
  {
    id: "upper",
    w: 30,
    pts: [
      [1580, 900],
      [1620, 700],
      [1640, 460],
      [1700, 180],
    ],
  },
  {
    id: "temple",
    name: "寺町通り",
    w: 30,
    pts: [
      [1000, 1080],
      [1030, 800],
      [1060, 560],
      [1120, 480],
    ],
  },
  {
    id: "lane",
    w: 22,
    pts: [
      [1040, 700],
      [1250, 660],
      [1430, 640],
      [1620, 620],
    ],
  },
  { id: "snake", name: "へび道", w: 18, pts: snake },
  {
    id: "north",
    w: 30,
    pts: [
      [80, 300],
      [600, 330],
      [1120, 300],
      [1700, 200],
      [2000, 190],
    ],
  },
  {
    id: "west",
    w: 26,
    pts: [
      [300, 1100],
      [280, 700],
      [300, 330],
    ],
  },
];
/** 石段（道の上に段を描く） */
export const STAIRS: [Pt, Pt] = [
  [1500, 980],
  [1580, 900],
];
export const RAIL: Pt[] = [
  [120, -20],
  [110, 700],
  [130, 1420],
];
export const STATION: Pt = [150, 1150];
export const POND = { cx: 470, cy: 520, rx: 120, ry: 70 };
export const PARK = { x: 360, y: 400, w: 260, h: 240 };
export const TEMPLE_GROUND = { x: 940, y: 330, w: 330, h: 190 };

/** 点の列を、角を丸めた SVG パスにする（Catmull-Rom を 3 次ベジェに直す） */
export function smooth(pts: Pt[]) {
  if (pts.length < 3) return `M${pts.map((p) => p.join(",")).join(" L")}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/* ---------- 家並みと木 ---------- */

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function distToSeg(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
const nearRoad = (p: Pt, pad: number) =>
  ROADS.some((r) => r.pts.some((q, i) => i > 0 && distToSeg(p, r.pts[i - 1], q) < r.w / 2 + pad)) ||
  RAIL.some((q, i) => i > 0 && distToSeg(p, RAIL[i - 1], q) < 30 + pad);
const inRect = (p: Pt, r: { x: number; y: number; w: number; h: number }, pad = 0) =>
  p[0] > r.x - pad && p[0] < r.x + r.w + pad && p[1] > r.y - pad && p[1] < r.y + r.h + pad;

export type House = { x: number; y: number; w: number; h: number; r: number; lit: boolean; tone: number };

export const HOUSES: House[] = (() => {
  const rand = rng(7);
  const out: House[] = [];
  for (let i = 0; i < 2600 && out.length < 420; i++) {
    const p: Pt = [60 + rand() * (MAP_W - 120), 60 + rand() * (MAP_H - 120)];
    if (nearRoad(p, 22) || inRect(p, PARK, 30) || inRect(p, TEMPLE_GROUND, 30)) continue;
    const w = 26 + rand() * 30;
    const h = 20 + rand() * 22;
    if (out.some((o) => Math.abs(o.x - p[0]) < (o.w + w) / 2 + 6 && Math.abs(o.y - p[1]) < (o.h + h) / 2 + 6)) continue;
    out.push({ x: p[0], y: p[1], w, h, r: (rand() - 0.5) * 8, lit: rand() > 0.45, tone: rand() });
  }
  return out;
})();

export const TREES: { x: number; y: number; r: number }[] = (() => {
  const rand = rng(21);
  const out: { x: number; y: number; r: number }[] = [];
  const area = (r: { x: number; y: number; w: number; h: number }, n: number) => {
    for (let i = 0; i < n; i++) {
      const p: Pt = [r.x + rand() * r.w, r.y + rand() * r.h];
      const dx = (p[0] - POND.cx) / (POND.rx + 14);
      const dy = (p[1] - POND.cy) / (POND.ry + 14);
      if (dx * dx + dy * dy < 1) continue;
      out.push({ x: p[0], y: p[1], r: 12 + rand() * 14 });
    }
  };
  area(PARK, 38);
  area({ ...TEMPLE_GROUND, h: 60 }, 14);
  area({ x: TEMPLE_GROUND.x, y: TEMPLE_GROUND.y + 150, w: 80, h: 40 }, 6);
  // 通り沿いの街路樹
  for (let i = 0; i < 14; i++) out.push({ x: 1640 + rand() * 30, y: 220 + i * 45, r: 10 + rand() * 6 });
  return out;
})();

/* ---------- さんぽコース ---------- */

export const COURSES: { id: string; name: string; minutes: number; body: string; stops: string[]; path: Pt[] }[] = [
  {
    id: "tabearuki",
    name: "食べ歩きコース",
    minutes: 40,
    body: "駅から坂の上まで、つまみながら歩く。お腹をすかせて来てください。",
    stops: ["coffee", "niku", "taiyaki", "suzume", "dandan"],
    path: [
      [170, 1100],
      [330, 1085],
      [470, 1095],
      [760, 1086],
      [1000, 1080],
      [1330, 1030],
      [1500, 980],
      [1560, 930],
    ],
  },
  {
    id: "yuugure",
    name: "夕ぐれコース",
    minutes: 60,
    body: "お寺から古本屋をまわって、石段で夕日を待つ。最後はひと風呂浴びて、酒場へ。",
    stops: ["temple", "hotaru", "dandan", "yu", "tomoshibi"],
    path: [
      [1120, 480],
      [1060, 560],
      [1040, 760],
      [1030, 900],
      [1000, 1080],
      [1330, 1030],
      [1500, 980],
      [1580, 900],
      [1620, 700],
      [1430, 640],
      [1430, 690],
    ],
  },
  {
    id: "hebi",
    name: "へび道コース",
    minutes: 30,
    body: "昔の川の跡をたどる、くねくねの路地。竹細工の工房を覗いて、公園の池まで。",
    stops: ["someya", "take"],
    path: [...snake.map(([x, y]) => [x, y] as Pt), [640, 330], [520, 460]],
  },
];

/* ---------- 時刻ごとの色 ---------- */

type Palette = {
  ground: string;
  block: string;
  house: string;
  roof: string;
  road: string;
  edge: string;
  water: string;
  tree: string;
  ink: string;
  glow: number;
};
const DAY: Palette = {
  ground: "#efe6d2",
  block: "#e6dac1",
  house: "#dccaa6",
  roof: "#b9674d",
  road: "#fbf6ea",
  edge: "#cdbd9c",
  water: "#9ccbd6",
  tree: "#86a86e",
  ink: "#3b2f22",
  glow: 0,
};
const DUSK: Palette = {
  ground: "#f1cfa6",
  block: "#ebc39a",
  house: "#dcae86",
  roof: "#a4513a",
  road: "#fde5c6",
  edge: "#d2a27a",
  water: "#eba88e",
  tree: "#8f8d56",
  ink: "#4a2a1c",
  glow: 0.35,
};
const NIGHT: Palette = {
  ground: "#1b1f33",
  block: "#20253c",
  house: "#2b3152",
  roof: "#3c3150",
  road: "#383f62",
  edge: "#141828",
  water: "#1c3452",
  tree: "#23384a",
  ink: "#e9e4f5",
  glow: 1,
};

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) =>
  "#" +
  hex(a)
    .map((v, i) => Math.round(v + (hex(b)[i] - v) * t))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");

/** 8時〜24時の時刻から、地図の配色を決める（15時まで昼、17時に夕焼け、19時半以降は夜） */
export function palette(hour: number): Palette {
  const blend = (a: Palette, b: Palette, t: number): Palette => ({
    ground: mix(a.ground, b.ground, t),
    block: mix(a.block, b.block, t),
    house: mix(a.house, b.house, t),
    roof: mix(a.roof, b.roof, t),
    road: mix(a.road, b.road, t),
    edge: mix(a.edge, b.edge, t),
    water: mix(a.water, b.water, t),
    tree: mix(a.tree, b.tree, t),
    ink: t < 0.5 ? a.ink : b.ink,
    glow: a.glow + (b.glow - a.glow) * t,
  });
  const k = (from: number, to: number) => Math.min(1, Math.max(0, (hour - from) / (to - from)));
  if (hour < 17) return blend(DAY, DUSK, k(15, 17));
  return blend(DUSK, NIGHT, k(17.5, 19.5));
}

export const isOpen = (s: Shop, hour: number) => hour >= s.open && hour < s.close;
export const fmtHour = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
