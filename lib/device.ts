// スマホ・タブレット（タッチ操作が主）かどうか。SSR では false を返す。
export const isTouch = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** Canvas の dpr。タッチ端末は上限を 1.25 に抑える（高 DPR の再描画負荷で WebGL コンテキストが落ち、画面が点滅するのを防ぐ） */
export const canvasDpr = (max = 2): [number, number] => (isTouch() ? [1, Math.min(max, 1.25)] : [1, max]);
