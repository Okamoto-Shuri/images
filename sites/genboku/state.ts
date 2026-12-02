// Site 側が墨を落とす位置と墨の色を書き込み、Scene が毎フレーム読んで流体に反映する。

/** x, y は画面の比率（左下が 0,0、右上が 1,1） */
export type Drop = { x: number; y: number; amount?: number; size?: number; shu?: boolean };

export const TINTS = [
  { name: "油煙墨", kana: "ゆえんぼく", body: "菜種油を燃やした煤から。深く艶のある漆黒で、濃く磨るほど力強い。", deep: "#121110", light: "#7f7b76" },
  { name: "青墨", kana: "せいぼく", body: "松の煤から。淡く溶くと青みが立ち、水墨画の遠景に使われる。", deep: "#131922", light: "#7c8b9b" },
  { name: "茶墨", kana: "ちゃぼく", body: "赤みを帯びた煤を練り込んだ墨。にじみが温かな茶色にほどける。", deep: "#1f1510", light: "#9b8270" },
  { name: "紫紺墨", kana: "しこんぼく", body: "藍と紫を少し加えた、当代の色墨。手紙や一筆箋に。", deep: "#1a1426", light: "#877b9e" },
];

export const inkState = { drops: [] as Drop[], tint: 0 };

export function dropInk(d: Drop) {
  inkState.drops.push(d);
}
