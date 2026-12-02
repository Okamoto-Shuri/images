// 樹種と張地。Site で選ぶと、Scene の椅子の素材が変わる。
// aged は20年使ったときの色（経年変化のスライダーで、color からこの色へ移る）
export const WOODS = [
  { id: "oak", name: "ナラ", en: "Oak", color: "#c9a57a", aged: "#b07e45", price: 0, body: "木目がはっきりとした、定番の広葉樹。明るく、使うほど飴色に。" },
  { id: "walnut", name: "ウォルナット", en: "Walnut", color: "#6b4a2f", aged: "#8f6d4c", price: 18000, body: "深いチョコレート色。経年で少しずつ明るく、柔らかな色に変わります。" },
  { id: "cherry", name: "ヤマザクラ", en: "Cherry", color: "#b0684a", aged: "#7e3a26", price: 12000, body: "はじめは淡いピンク、数年で深い赤褐色へ。色の変化がいちばん大きい木。" },
  { id: "ash", name: "タモ", en: "Ash", color: "#e2cfb0", aged: "#cfae78", price: 0, body: "白く、しなやかで粘り強い。北欧の家具にもよく使われる木です。" },
] as const;

export const FABRICS = [
  { id: "kinari", name: "生成り", color: "#e9e0cf" },
  { id: "sumi", name: "墨", color: "#34302c" },
  { id: "karashi", name: "からし", color: "#c9a13b" },
  { id: "fukamidori", name: "深緑", color: "#2f4a3a" },
] as const;

/** assemble: 部材が組み上がった度合い 0〜1。wood / fabric は選ばれているインデックス */
// years: 使った年数 0〜20。木は色が深まり（またはあせ）、布は日に焼けて少し淡くなる
export const kigiState = { assemble: 0, wood: 0, fabric: 0, years: 0 };
