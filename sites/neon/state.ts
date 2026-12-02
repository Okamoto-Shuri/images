// Site 側の ScrollTrigger が書き込み、Scene が毎フレーム読む値。どれも 0〜1。
export const neonState = {
  /** ハイスコアの節に近づくほど 1。インベーダーの編隊が空から降りてくる */
  invade: 0,
  /** ハイスコアの節（ピン留め中）の進み具合。進むほど編隊が撃ち落とされる */
  battle: 0,
  /** 最後の節（CONTINUE?）に近づくほど 1。ハイパースペースへ跳ぶ */
  warp: 0,
};

// ミニゲームの状態。Arcade（Site 側）が始めて、Scene が得点と残機を書き換える
export const neonGame = {
  playing: false,
  /** 始まってからの秒数。道が速くなっていく */
  elapsed: 0,
  score: 0,
  lives: 3,
  /** 取ったコインや、ぶつかった回数など。Arcade の効果音と表示に使う */
  coins: 0,
  hits: 0,
  smashed: 0,
};

export function resetNeonState() {
  neonState.invade = 0;
  neonState.battle = 0;
  neonState.warp = 0;
  neonGame.playing = false;
}
