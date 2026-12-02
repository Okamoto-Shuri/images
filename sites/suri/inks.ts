// リソグラフのインクの組み合わせ。ink1 は明るい色（面）、ink2 は暗い色（文字と線）
export const COMBOS = [
  { key: "pb", name: "蛍光ピンク × ブルー", ink1: "#ff48b0", ink2: "#0078bf" },
  { key: "yf", name: "イエロー × フェデラルブルー", ink1: "#ffe800", ink2: "#3d5588" },
  { key: "ot", name: "オレンジ × ティール", ink1: "#ff6c2f", ink2: "#00838a" },
  { key: "gp", name: "グリーン × パープル", ink1: "#00a95c", ink2: "#765ba7" },
  { key: "pk", name: "蛍光ピンク × ブラック", ink1: "#ff48b0", ink2: "#1b1b1b" },
] as const;
export type Combo = (typeof COMBOS)[number];

export const PAPER = "#f3efe4";

/** Site が書き、Scene が読む */
export const suriState = { ink1: COMBOS[0].ink1 as string, ink2: COMBOS[0].ink2 as string, lpi: 7, mis: 0 };

export const PAPERS = [
  { key: "joshitsu", name: "上質紙", yen: 3 },
  { key: "warabanshi", name: "わら半紙", yen: 2 },
  { key: "iro", name: "色上質紙", yen: 5 },
] as const;
export const SIZES = [
  { key: "A5", k: 0.6 },
  { key: "A4", k: 1 },
  { key: "B4", k: 1.3 },
  { key: "A3", k: 1.6 },
] as const;

export const ZINES = [
  { title: "喫茶店の灰皿図鑑", who: "純喫茶研究会", pages: 24 },
  { title: "東京の給水塔", who: "たかいところ部", pages: 32 },
  { title: "銭湯のペンキ絵", who: "湯けむり写生会", pages: 20 },
  { title: "夜勤明けの朝ごはん", who: "午前6時の会", pages: 16 },
  { title: "電柱の番号を読む", who: "路上観察ノート", pages: 28 },
  { title: "わたしの団地", who: "3号棟の住人", pages: 36 },
  { title: "手書きの値札", who: "商店街ウォッチ", pages: 12 },
  { title: "終電のあとの駅", who: "ホームの端", pages: 20 },
];
