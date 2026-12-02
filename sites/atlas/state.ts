// flip: 本のページがめくれる進み具合 0〜1、grow: 知識のノードが広がる進み具合 0〜1、away: 本が奥へ退く進み具合 0〜1、rise: 退いた本から樹が大樹へ育つ進み具合 0〜1。
// Site 側の ScrollTrigger が書き込み、Scene が毎フレーム読む。
export const atlasState = { flip: 0, grow: 0, away: 0, rise: 0 };
