export type Lens = "structure" | "thermal" | "pipes";

export const LENSES: { key: Lens; name: string; en: string; body: string }[] = [
  { key: "structure", name: "構造", en: "STRUCTURE", body: "柱・梁・筋交い・土台。家を支える骨組みを見ます" },
  { key: "thermal", name: "断熱", en: "THERMAL", body: "壁の表面温度。青いところから、熱が逃げています" },
  { key: "pipes", name: "配管", en: "PIPES", body: "給水・給湯・排水。床下と壁の中の管を見ます" },
];

export type Spot = {
  id: string;
  lens: Lens;
  at: [number, number, number];
  name: string;
  body: string;
  cost: number;
  /** 直すと上がる耐震評点 */
  score?: number;
};

export const SPOTS: Spot[] = [
  {
    id: "sill",
    lens: "structure",
    at: [-1.5, 0.15, -3],
    name: "北側の土台の腐れ",
    body: "シロアリの食害で、土台の中が空洞になっています。",
    cost: 380000,
    score: 0.18,
  },
  {
    id: "brace",
    lens: "structure",
    at: [4, 1.4, 1],
    name: "1階東の壁に筋交いなし",
    body: "地震の横揺れを受け止める斜めの材が、この壁だけ入っていません。",
    cost: 220000,
    score: 0.28,
  },
  {
    id: "joint",
    lens: "structure",
    at: [-4, 2.8, 3],
    name: "柱と梁のつなぎ金物なし",
    body: "揺れで柱が抜けないよう、金物で留めなおします。",
    cost: 150000,
    score: 0.14,
  },
  { id: "wall", lens: "thermal", at: [1.8, 4.3, -3], name: "2階北の壁の断熱材の欠け", body: "壁の中の断熱材がずり落ち、上半分が空っぽです。", cost: 160000 },
  {
    id: "window",
    lens: "thermal",
    at: [-2, 1.5, 3],
    name: "1階南の単板ガラス",
    body: "冬は窓から、部屋の熱の半分近くが逃げています。内窓を付けます。",
    cost: 240000,
  },
  { id: "leak", lens: "pipes", at: [2.6, 3.2, -1.2], name: "2階浴室の給水管の漏れ", body: "継ぎ目から、少しずつ水が漏れています。", cost: 90000 },
  { id: "rust", lens: "pipes", at: [-3.2, 0.5, -1], name: "床下の鉄管の錆", body: "築45年の鉄管が、内側から錆びています。樹脂管に替えます。", cost: 300000 },
];

export const SCORE_BEFORE = 0.62;

/** Scene が毎フレーム書き、Site が読む。レンズの位置（px）とホットスポットの画面上の位置 */
export const sukashiState = {
  ring: null as HTMLElement | null,
  radius: 130,
  spots: SPOTS.map(() => ({ x: 0, y: 0, inLens: false })),
};
