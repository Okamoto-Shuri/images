export type Kind = "tee" | "jacket" | "jeans" | "dress" | "cap" | "sneaker" | "sweater" | "coat" | "shirt" | "boots" | "skirt" | "bag";

export type Item = { id: string; no: string; name: string; era: string; size: string; start: number; kind: Kind; color: string };

// 値札の元の値段。入荷した瞬間から、20時間かけて 30% まで下がり続ける
export const ITEMS: Item[] = [
  { id: "a", no: "0412", name: "無地Tシャツ 杢グレー", era: "1990s", size: "M", start: 6800, kind: "tee", color: "#bdbdbd" },
  { id: "b", no: "0413", name: "デニムジャケット 3rd型", era: "1970s", size: "L", start: 38000, kind: "jacket", color: "#3b5b9a" },
  { id: "c", no: "0414", name: "5ポケットジーンズ 赤耳", era: "1980s", size: "W32", start: 24000, kind: "jeans", color: "#26407a" },
  { id: "d", no: "0415", name: "花柄ワンピース", era: "1970s", size: "F", start: 9800, kind: "dress", color: "#e89ab5" },
  { id: "e", no: "0416", name: "6パネルキャップ", era: "1990s", size: "F", start: 3200, kind: "cap", color: "#1e7a3c" },
  { id: "f", no: "0417", name: "キャンバススニーカー", era: "1980s", size: "27cm", start: 12000, kind: "sneaker", color: "#f4f1e6" },
  { id: "g", no: "0418", name: "アランニット", era: "1980s", size: "L", start: 14000, kind: "sweater", color: "#e9dfc6" },
  { id: "h", no: "0419", name: "ステンカラーコート", era: "1960s", size: "M", start: 28000, kind: "coat", color: "#b69b6a" },
  { id: "i", no: "0420", name: "ボウリングシャツ", era: "1950s", size: "M", start: 16000, kind: "shirt", color: "#d93a2b" },
  { id: "j", no: "0421", name: "ワークブーツ", era: "1970s", size: "26.5", start: 32000, kind: "boots", color: "#7a4a26" },
  { id: "k", no: "0422", name: "プリーツスカート", era: "1980s", size: "S", start: 5400, kind: "skirt", color: "#2b2b2b" },
  { id: "l", no: "0423", name: "レザーショルダーバッグ", era: "1970s", size: "F", start: 11000, kind: "bag", color: "#9a5a2a" },
];

const DROP_MS = 20 * 3600 * 1000;
export const FLOOR = 0.3;

/** 今日の0時から、1点ずつ97分おきに入荷した、ということにする */
export function listedAt(i: number, now: number) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime() + i * 97 * 60 * 1000;
}

export function priceAt(it: Item, i: number, now: number) {
  const t = Math.max(0, Math.min(1, (now - listedAt(i, now)) / DROP_MS));
  return it.start * (1 - (1 - FLOOR) * t);
}

/** 1秒あたりの値下がり（円） */
export const perSec = (it: Item) => (it.start * (1 - FLOOR)) / (DROP_MS / 1000);

export const SHAPES: Record<Kind, string> = {
  tee: "M30 20 L18 26 L8 40 L20 48 L26 42 L26 88 L74 88 L74 42 L80 48 L92 40 L82 26 L70 20 Q60 30 50 30 Q40 30 30 20 Z",
  jacket: "M32 14 L18 20 L10 82 L22 84 L28 40 L28 90 L72 90 L72 40 L78 84 L90 82 L82 20 L68 14 L58 22 L50 60 L42 22 Z",
  jeans: "M28 8 L72 8 L78 92 L56 92 L50 36 L44 92 L22 92 Z",
  dress: "M40 8 L60 8 L58 30 L80 92 L20 92 L42 30 Z",
  cap: "M18 62 Q18 24 50 24 Q82 24 82 62 Z M50 62 L94 66 L84 74 L50 68 Z",
  sneaker: "M8 72 L8 50 L28 48 L44 32 L60 44 L92 54 L94 72 Z",
  sweater: "M34 16 L16 22 L8 86 L22 88 L28 40 L26 90 L74 90 L72 40 L78 88 L92 86 L84 22 L66 16 Q58 26 50 26 Q42 26 34 16 Z",
  coat: "M34 8 L18 16 L12 70 L24 72 L28 36 L24 94 L76 94 L72 36 L76 72 L88 70 L82 16 L66 8 L56 20 L50 50 L44 20 Z",
  shirt: "M32 14 L18 20 L8 40 L20 48 L26 42 L26 90 L74 90 L74 42 L80 48 L92 40 L82 20 L68 14 L58 26 L50 18 L42 26 Z",
  boots: "M30 10 L56 10 L56 60 L88 70 L90 90 L28 90 Z",
  skirt: "M32 14 L68 14 L84 88 L16 88 Z",
  bag: "M20 40 L80 40 L84 88 L16 88 Z M34 40 Q34 12 50 12 Q66 12 66 40",
};

// 服の上に描き足す線（縫い目やボタン）
export const DETAILS: Partial<Record<Kind, string>> = {
  jacket: "M50 60 L50 90 M34 50 L44 50 M56 50 L66 50",
  jeans: "M28 20 L72 20 M36 20 Q38 32 46 30 M64 20 Q62 32 54 30",
  sneaker: "M8 66 L94 66 M44 40 L52 52 M50 38 L58 48",
  sweater: "M26 84 L74 84 M40 30 L40 84 M60 30 L60 84 M50 26 L50 84",
  coat: "M50 50 L50 94 M44 62 L44 62 M44 72 L44 72",
  shirt: "M50 26 L50 90 M26 56 L74 56",
  boots: "M28 80 L90 80 M40 20 L50 20 M40 30 L50 30 M40 40 L50 40",
  skirt: "M38 14 L28 88 M50 14 L50 88 M62 14 L72 88",
};
