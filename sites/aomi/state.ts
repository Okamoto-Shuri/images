// 水深の帯。Scene は depth（0〜1）で水の色と生き物を変え、Site は水深メーターに使う。
export const ZONES = [
  { from: 0, to: 200, name: "表層", en: "Sunlight zone", body: "太陽の光が届く明るい海。イワシの大群が、光の網の下で渦を巻きます。", creature: "マイワシ · 約3,000匹" },
  { from: 200, to: 1000, name: "中深層", en: "Twilight zone", body: "光はほとんど届かず、青がどんどん深くなる。生き物は自分で光りはじめます。", creature: "ホタルイカ · ハダカイワシ" },
  { from: 1000, to: 4000, name: "深層", en: "Midnight zone", body: "真っ暗で、水温は4℃。ここに暮らすクラゲは、青白い光で獲物を誘います。", creature: "ユウレイクラゲ · メンダコ" },
] as const;

export const MAX_DEPTH = 2000;

/** depth: 潜った深さ 0〜1（Site の ScrollTrigger が書き込む） */
// feed: クリックした画面の位置（-1〜1）。Scene が取り出して、そこから餌を落とす / eaten: 食べられた餌の数
export const aomiState = { depth: 0, feed: [] as { x: number; y: number }[], eaten: 0 };
