// 配送先。Scene は地図上の位置にルートを伸ばし、Site は一覧と見積もりに使う。
export const DESTS = [
  { name: "札幌", x: 5.5, z: -9, days: 2, zone: 3 },
  { name: "仙台", x: 6.5, z: -4.5, days: 1, zone: 2 },
  { name: "名古屋", x: -4, z: 1.5, days: 1, zone: 1 },
  { name: "大阪", x: -7, z: 3, days: 1, zone: 1 },
  { name: "広島", x: -10.5, z: 4.5, days: 2, zone: 2 },
  { name: "福岡", x: -13, z: 7, days: 2, zone: 3 },
] as const;

/** stack: コンテナが積み上がった度合い 0〜1、routes: 配送ルートが伸びた度合い 0〜1 */
export const minatoState = { stack: 0, routes: 0 };
