// Site と Scene で共有する値。Scene が毎フレーム読み、Site の UI もこれを表示する。
export const auraState = {
  /** 肌の水分量 0〜1。時間とともに下がり、製品を落とすと上がる */
  moisture: 0.18,
  /** 最後に落とした製品の色 */
  tone: "#f4a9c6",
  /** 製品を落とした瞬間に増える番号。Scene はこれが変わったら波紋を立てる */
  drops: 0,
  /** 落とした位置（オブジェの中心から見た画面上の向き、-1〜1） */
  dropDir: { x: 0, y: 1 },
  /** オブジェの画面上の位置と半径（px）。ドロップの当たり判定に使う */
  screen: { x: 0, y: 0, r: 0 },
};

export function resetAuraState() {
  auraState.moisture = 0.18;
  auraState.tone = "#f4a9c6";
  auraState.drops = 0;
}
