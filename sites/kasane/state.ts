// ケーキの層の材料。Site のビルダーで選んだ順に、Scene が下から積み上げる。
export const INGREDIENTS = {
  sponge: { name: "スポンジ", color: "#f1d08a", h: 0.34, price: 0 },
  cream: { name: "生クリーム", color: "#fffaf0", h: 0.14, price: 0 },
  berry: { name: "いちご", color: "#e0485e", h: 0.15, price: 300 },
  matcha: { name: "抹茶スポンジ", color: "#93b25e", h: 0.34, price: 200 },
  choco: { name: "ガナッシュ", color: "#5a3322", h: 0.2, price: 250 },
  custard: { name: "カスタード", color: "#f5d46e", h: 0.12, price: 100 },
  jam: { name: "カシスジャム", color: "#7d1d45", h: 0.07, price: 150 },
  pistachio: { name: "ピスタチオクリーム", color: "#c3d58c", h: 0.14, price: 350 },
} as const;

export type IngredientId = keyof typeof INGREDIENTS;
export type Layer = { uid: number; id: IngredientId };

let uid = 0;
export const newLayer = (id: IngredientId): Layer => ({ uid: ++uid, id });

/**
 * stack: 層が積み上がった度合い 0〜1、cut: ひと切れを引き出した度合い 0〜1、plate: チョコプレートの文字
 * layers と version は Site が書き換え、Scene は version の変化を見て作り直す
 */
export const kasaneState = {
  stack: 0,
  cut: 0,
  version: 0,
  plate: "Happy Birthday",
  layers: (["sponge", "cream", "berry", "sponge", "cream", "berry", "sponge", "cream"] as IngredientId[]).map(newLayer),
};

export function setLayers(layers: Layer[]) {
  kasaneState.layers = layers;
  kasaneState.version++;
}
