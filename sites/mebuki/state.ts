// grow: 種 → 根 → 茎と葉 → 実、の育ち具合 0〜1。Site 側の ScrollTrigger が書き込み、Scene が毎フレーム読む。
// ここから下は「育ててみる」の節で使う値
// care: その節に入っているほど 1 / water: 土の水分 0〜1 / light: 育成ライトの強さ 0〜1
// health: 葉の元気 0〜1（下がると黄ばむ） / rain: 水やりの瞬間に 1、Scene が減衰させる
export const mebukiState = { grow: 0.1, care: 0, water: 0.5, light: 0.6, health: 1, rain: 0 };

export function resetMebukiState() {
  Object.assign(mebukiState, { grow: 0.1, care: 0, water: 0.5, light: 0.6, health: 1, rain: 0 });
}
