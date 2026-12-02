// Site の ScrollTrigger と UI が書き込み、Scene が毎フレーム読む。

/** 3D のタワーの階数（1階ぶんを実際の3フロアとして扱う） */
export const FLOORS = 15;

/** カメラのカット。Site の各セクションに data-shot で対応する */
export const SHOT = { hero: 0, intro: 1, structure: 2, amenity: 3, plan: 4, view: 5, loan: 6, outline: 7, faq: 8, visit: 9 } as const;

/** 間取りを見せるときに引き出す階（3D 上の番号） */
export const PLAN_FLOOR = 9;

/** 共用施設のカードの並び。カメラはこの順に階をたどる */
export const AMENITY_FLOORS = [45, 30, 3, 1];

export const soranoState = {
  /** 各階が上下に離れる量 0〜1 */
  explode: 0,
  /** 引き出して見せる階（-1 なら無し） */
  floor: -1,
  /** 光らせて示す階（引き出さない。-1 なら無し） */
  mark: -1,
  /** 地震の揺れを見せる強さ 0〜1 */
  quake: 0,
  /** いまのカット（SHOT）と、そのセクション内の進み具合 0〜1 */
  shot: 0,
  sub: 0,
  /** 眺望セクションでカメラを置く階（1〜45） */
  viewFloor: 24,
  /** 眺望セクションで見せる時刻。階数ごとの景色に合わせて Site が決める */
  viewHour: 14,
  /** 間取り 0〜2 と、強調する部屋（-1 なら無し） */
  plan: 1,
  room: -1,
  /** Scene が毎フレーム書く、いま表示している時刻（0〜24） */
  clock: 5,
};
