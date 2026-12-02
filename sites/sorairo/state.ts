export const COLORS = [
  { key: "aqua", name: "アクア", hex: "#3fc8e6" },
  { key: "lime", name: "ライム", hex: "#9be15d" },
  { key: "tangerine", name: "タンジェリン", hex: "#ff9a3c" },
  { key: "grape", name: "グレープ", hex: "#8e6bd6" },
  { key: "strawberry", name: "ストロベリー", hex: "#ff5a8a" },
  { key: "snow", name: "スノー", hex: "#dfe8f2" },
] as const;

export const STICKERS = ["★", "♪", "♡", "☆", "✿", "☀", "☂", "✈", "☺", "♨"];

export type Mode = "boot" | "menu" | "mail" | "sent";

/** Site が書き、Scene が読む（React を通さない） */
export const aeroState = {
  open: 0,
  spin: 0,
  front: 0,
  away: 0,
  color: COLORS[0].hex as string,
  mode: "boot" as Mode,
  modeAt: 0,
  to: "ゆうこ",
  text: "あしたの花火、たのしみだね！",
  stickers: [] as { c: string; x: number; y: number; s: number }[],
  version: 0,
};

export const PLANS = [
  { key: "sora", name: "そら", gb: "5GB", price: 1980, body: "メールとウェブが中心の人に" },
  { key: "umi", name: "うみ", gb: "20GB", price: 2980, body: "動画も音楽も、外で楽しむ人に" },
  { key: "hoshi", name: "ほし", gb: "無制限", price: 3980, body: "つながりっぱなしでいたい人に" },
] as const;
