import * as THREE from "three";

export type Shot = {
  cam: [number, number, number];
  look: [number, number, number];
  focus: [number, number, number];
  fov: number;
  f: number;
};

/** 35mm判換算の焦点距離（mm）から、縦の画角（度）を出す */
export const fovOf = (mm: number) => THREE.MathUtils.radToDeg(2 * Math.atan(12 / mm));

// スライドごとのカメラ位置・画角・ピント位置・絞り。Site の GSAP タイムラインがこの値へ向けて view と focus をトゥイーンする
export const SHOTS: Shot[] = [
  {
    cam: [0, 1.3, 5.4],
    look: [0, 0.6, -2],
    focus: [0, 2.6, -17],
    fov: fovOf(35),
    f: 1.8,
  },
  {
    cam: [0, 2.1, 4.6],
    look: [0, 0.2, -3],
    focus: [-0.3, 0.6, -0.8],
    fov: fovOf(24),
    f: 5.6,
  },
  {
    cam: [1.9, 1.0, 4.6],
    look: [0.5, 0.45, 0.6],
    focus: [0.5, 0.5, 0.6],
    fov: fovOf(50),
    f: 1.2,
  },
  {
    cam: [-3.2, 1.3, 5.6],
    look: [-0.3, 0.8, -0.8],
    focus: [-0.3, 0.85, -0.8],
    fov: fovOf(85),
    f: 1.4,
  },
  {
    cam: [0.1, 0.9, 4.7],
    look: [-0.9, 0.36, 1.6],
    focus: [-0.9, 0.4, 1.6],
    fov: fovOf(100),
    f: 2.8,
  },
  {
    cam: [0, 1.5, 5.2],
    look: [0, 0.5, -1.6],
    focus: [1.4, 0.6, -2.6],
    fov: fovOf(35),
    f: 2,
  },
];

/** 現在のカメラ（GSAP が書き、Scene が毎フレーム読む） */
export const view = {
  camX: SHOTS[0].cam[0],
  camY: SHOTS[0].cam[1],
  camZ: SHOTS[0].cam[2],
  lookX: SHOTS[0].look[0],
  lookY: SHOTS[0].look[1],
  lookZ: SHOTS[0].look[2],
  fov: SHOTS[0].fov,
  f: SHOTS[0].f,
};

/** ピントを合わせている位置（ワールド座標）。screen は Scene が書く画面上の位置（px） */
export const focus = new THREE.Vector3(...SHOTS[0].focus);
export const focalState = {
  play: false,
  screen: { x: 0, y: 0, visible: false },
  distance: 0,
  /** シャッター。Site が関数を置くと、Scene が次のフレームを描いた直後に画面を写して渡す */
  shoot: null as null | ((url: string) => void),
};

/** 絞りと画角から、ピントの合う奥行き（m）とボケの大きさを決める */
export const focusRange = (f: number, fov: number) => Math.max(0.08, 0.15 * Math.pow(f, 1.5) * Math.pow(fov / 40, 1.5));
export const bokehScale = (f: number) => THREE.MathUtils.clamp(8 / f, 0.8, 7);
/** 35mm判換算の焦点距離（縦の画角から） */
export const focalLength = (fov: number) => Math.round(12 / Math.tan(THREE.MathUtils.degToRad(fov / 2)));
