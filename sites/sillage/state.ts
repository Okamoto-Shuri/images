// 香りの3段階。Scene の粒子は note（0 トップ〜2 ラスト の連続値）で形と色を補間する。
export const NOTES = [
  {
    key: "top",
    label: "Top",
    ja: "トップノート",
    time: "0〜15分",
    colors: ["#f4e27a", "#b8f0a0"],
    body: "ふたを開けて最初に立つ、軽やかな香り。柑橘やハーブが、弾けるように広がって消えていきます。",
    items: ["ベルガモット", "ゆず", "ミント"],
  },
  {
    key: "middle",
    label: "Middle",
    ja: "ミドルノート",
    time: "15分〜2時間",
    colors: ["#f2a7c8", "#b690d8"],
    body: "香りの中心になる、花の層。肌の温度でゆっくり開き、身にまとう人のまわりを渦のようにめぐります。",
    items: ["ジャスミン", "イリス", "すずらん"],
  },
  {
    key: "last",
    label: "Last",
    ja: "ラストノート",
    time: "2時間〜",
    colors: ["#e7a868", "#8a5a3c"],
    body: "最後まで肌に残る、深い香り。木や樹脂の重さが、低いところで静かに漂い続けます。",
    items: ["サンダルウッド", "ムスク", "アンバー"],
  },
] as const;

/** note: 0 トップ → 1 ミドル → 2 ラスト */
// custom: 調香台でつくった香りの色（ノートごとに2色）。mix が 1 に近いほど、背景の粒子がその色になる
export const sillageState = { note: 0, mix: 0, custom: [["#f4e27a", "#b8f0a0"], ["#f2a7c8", "#b690d8"], ["#e7a868", "#8a5a3c"]] as string[][] };
