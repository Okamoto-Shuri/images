import type Lenis from "lenis";

// Lenis が毎フレーム書き込み、R3F の useFrame が読む共有値。React の state を経由しないので再レンダーが起きない。
export const scrollState = {
  progress: 0,
  velocity: 0,
  scroll: 0,
};

/** いま動いている Lenis。ページ内の位置へ動かしたいとき（lenis.scrollTo）に使う */
export const lenisRef: { current: Lenis | null } = { current: null };
