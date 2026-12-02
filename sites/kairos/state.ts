// 文字盤・針・ベルトの選択肢。Site で選ぶと Scene の時計に反映される。
export const DIALS = [
  { id: "noir", name: "漆黒", color: "#111113", index: "#d8b56a" },
  { id: "blanc", name: "白磁", color: "#efece4", index: "#1a1a1a" },
  { id: "bleu", name: "群青", color: "#1b2c5a", index: "#e9e9ea" },
  { id: "vert", name: "深緑", color: "#1d3a2e", index: "#d8b56a" },
] as const;

export const METALS = [
  { id: "gold", name: "イエローゴールド", color: "#d8b56a", price: 380000 },
  { id: "steel", name: "ステンレス", color: "#cfd3d8", price: 0 },
  { id: "rose", name: "ローズゴールド", color: "#d99a7e", price: 360000 },
] as const;

export const STRAPS = [
  { id: "brown", name: "カーフ ブラウン", color: "#5a3a22", price: 0 },
  { id: "black", name: "アリゲーター 黒", color: "#141414", price: 48000 },
  { id: "navy", name: "ナイロン 紺", color: "#1d2a44", price: 0 },
] as const;

/** explode: 分解の度合い 0〜1。dial / metal / strap は選ばれているインデックス */
export const kairosState = { explode: 0, dial: 0, metal: 1, strap: 0, wind: false, power: 1, reset: 0 };
// wind: 巻き上げの節にいるあいだ true。そのあいだは power（ゼンマイの残り 0〜1）で動き、0 になると止まる
// reset: 増えるたびに Scene が針を今の時刻に合わせ直す
