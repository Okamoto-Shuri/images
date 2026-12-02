import type { Theme } from "./route";

/** 車窓の景色の配分（Site がスクロール位置から書き、Window が読む）と、列車の見かけの速さ */
export const gekkoState: { theme: Theme; speed: number } = { theme: [1, 0, 0, 0], speed: 1.5 };
