import * as THREE from "three";

// カラーセレクターで選ばれた配色。先頭がメインの色で、残りは差し色。Scene 側で毎フレーム補間する。
export const PALETTE_SIZE = 5;
export const voltState = {
  palette: Array.from({ length: PALETTE_SIZE }, () => new THREE.Color("#00f0ff")),
  /** 発進体験の車速（km/h）。Site が毎フレーム書き、Scene のトンネルの速さになる */
  speed: 0,
  /** いまの加速度（km/h/s）。カメラの揺れと画角に使う */
  accel: 0,
};

export function setVoltPalette(hexes: readonly string[]) {
  voltState.palette.forEach((c, i) => c.set(hexes[i] ?? hexes[0]));
}
