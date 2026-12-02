// beat: 大きな波紋を出す合図。1 になり、Scene 側で 0 へ減衰させる
// hits: パッドを叩いたときの波紋の予約。Scene が毎フレーム取り出して地形に落とす（x: -1〜1 の左右位置、s: 強さ）
// hype: 盛り上がりメーター 0〜1。地形のうねりの大きさに足す
export const pulseState = {
  beat: 0,
  hits: [] as { x: number; s: number; hue: number }[],
  hype: 0,
};
