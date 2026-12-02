// 種目ごとの体の動き。Scene が姿勢を解いて角度を書き込み、Site が表示する。

// 各部位の長さ（m）
export const SHIN = 0.44;
export const THIGH = 0.45;
export const TORSO = 0.52;
export const UPPER = 0.29;
export const FORE = 0.27;
export const NECK = 0.26;
export const HIP_W = 0.12;
export const SHOULDER_W = 0.2;
const ANKLE_Y = 0.08;

export type V3 = [number, number, number];
export type Joint = "knee" | "hip" | "elbow" | "shoulder";
export type Angles = Record<Joint, number>;

/**
 * ある瞬間の姿勢。足首（と手）の位置を決め、膝と肘は IK で解く。
 * 座標は右が +x、体の正面が +z。feet / hands は [左, 右]。pole は右側の値で、左側は x を反転して使う。
 */
export type Pose = {
  /** 骨盤の高さ y と前後の位置 z */
  pelvis: [number, number];
  /** 上体の傾き（0 で直立、π/2 で頭が正面方向に水平） */
  lean: number;
  /** 上体に対する頭の傾き */
  neck?: number;
  feet: [V3, V3];
  /** 膝が曲がる向き */
  kneePole: V3;
  /** 肩の角度で振る腕（plane 0 で前後、1 で左右）か、手の位置を決めて IK で解く腕 */
  arms: { sh: number; el: number; plane: number } | { hands: [V3, V3]; pole: V3 };
};

export type Exercise = {
  id: string;
  name: string;
  en: string;
  /** 1回の秒数 */
  tempo: number;
  /** 見せる向き（Y 軸まわりの回転） */
  yaw?: number;
  cue: string;
  /** 1回の動作の中の位置 p（0 → 1 → 0 と往復）での姿勢 */
  pose: (p: number) => Pose;
  /** 1回ごとの最小（min）か最大（max）の角度で、フォームを判定する */
  target: { joint: Joint; best: "min" | "max"; deg: number };
  good: string;
  more: string;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const both = (x: number, y: number, z: number): [V3, V3] => [
  [-x, y, z],
  [x, y, z],
];
const FEET = both(HIP_W, ANKLE_Y, 0);
const FWD: V3 = [0, 0, 1];

/** 足首から膝・股関節を曲げていったときの骨盤の位置 */
function stand(knee: number, ankle: number): [number, number] {
  const ky = ANKLE_Y + Math.cos(ankle) * SHIN;
  const kz = Math.sin(ankle) * SHIN;
  const th = ankle - knee;
  return [ky + Math.cos(th) * THIGH, kz + Math.sin(th) * THIGH];
}

// プッシュアップ: つま先を支点に、体を一直線のまま傾ける
const PUSH_Z = -0.8;
const PUSH_LEN = SHIN + THIGH - 0.001;
const PUSH_TOP = 0.39;
const PUSH_HAND_Z = PUSH_Z + (PUSH_LEN + TORSO) * Math.cos(PUSH_TOP);

export const EXERCISES: Exercise[] = [
  {
    id: "squat",
    name: "スクワット",
    en: "Squat",
    tempo: 3.2,
    cue: "膝とつま先を同じ向きに。太ももが床と平行になるまで下ろします。",
    pose: (p) => ({ pelvis: stand(p * 1.75, p * 0.55), lean: p * 0.72, feet: FEET, kneePole: FWD, arms: { sh: p * 1.45, el: 0.1, plane: 0 } }),
    target: { joint: "knee", best: "min", deg: 100 },
    good: "深さ OK",
    more: "もう少し深く",
  },
  {
    id: "hinge",
    name: "ヒップヒンジ",
    en: "Hip hinge",
    tempo: 3,
    cue: "膝は軽く曲げたまま、お尻を後ろへ引いて上体を倒します。背中はまっすぐ。",
    pose: (p) => ({ pelvis: stand(0.25 + p * 0.15, 0.08), lean: p * 1.25, feet: FEET, kneePole: FWD, arms: { sh: p * 0.12, el: 0.05, plane: 0 } }),
    target: { joint: "hip", best: "min", deg: 110 },
    good: "股関節から倒せています",
    more: "もう少しお尻を引いて",
  },
  {
    id: "press",
    name: "ショルダープレス",
    en: "Shoulder press",
    tempo: 2.6,
    cue: "肘を肩の高さから、真上へ押し上げます。腰を反らさないように。",
    pose: (p) => ({ pelvis: stand(0.05, 0), lean: 0, feet: FEET, kneePole: FWD, arms: { sh: 1.6 + p * 1.45, el: 1.7 * (1 - p), plane: 1 } }),
    target: { joint: "elbow", best: "max", deg: 160 },
    good: "腕が伸びきっています",
    more: "もう少し上まで",
  },
  {
    id: "lunge",
    name: "ランジ",
    en: "Lunge",
    tempo: 3,
    cue: "足を前後に開き、後ろの膝を床に近づけるように真下へ沈みます。上体は起こしたまま。",
    pose: (p) => {
      const y = lerp(0.87, 0.55, p);
      return {
        pelvis: [y, 0],
        lean: 0.06,
        feet: [
          [-HIP_W, ANKLE_Y + 0.05 * p, -0.4],
          [HIP_W, ANKLE_Y, 0.38],
        ],
        kneePole: FWD,
        // 手は腰に当てる
        arms: { hands: both(0.21, y + 0.03, 0.05), pole: [1, 0, -1] },
      };
    },
    target: { joint: "knee", best: "min", deg: 100 },
    good: "前の膝が90度まで曲がっています",
    more: "もう少し真下へ",
  },
  {
    id: "pushup",
    name: "プッシュアップ",
    en: "Push-up",
    tempo: 2.4,
    cue: "頭からかかとまで一直線のまま、胸を床に近づけます。肘は体から45度くらいに開きます。",
    pose: (p) => {
      const th = lerp(PUSH_TOP, 0.25, p);
      return {
        pelvis: [ANKLE_Y + PUSH_LEN * Math.sin(th), PUSH_Z + PUSH_LEN * Math.cos(th)],
        lean: Math.PI / 2 - th,
        feet: both(0.1, ANKLE_Y, PUSH_Z),
        kneePole: [0, -1, 0],
        arms: { hands: both(0.27, 0.04, PUSH_HAND_Z), pole: [0.8, 0.3, -0.8] },
      };
    },
    target: { joint: "elbow", best: "min", deg: 100 },
    good: "胸まで下ろせています",
    more: "もう少し深く",
  },
  {
    id: "jack",
    name: "ジャンピングジャック",
    en: "Jumping jack",
    tempo: 1.3,
    yaw: -0.5,
    cue: "跳びながら足を肩幅より広く開き、同時に両腕を頭の上まで振り上げます。",
    pose: (p) => {
      const hop = 0.09 * Math.sin(Math.PI * p);
      const spread = 0.3 * p;
      return {
        pelvis: [ANKLE_Y + hop + Math.sqrt(0.885 ** 2 - spread ** 2), 0],
        lean: 0,
        feet: both(HIP_W + spread, ANKLE_Y + hop, 0),
        kneePole: FWD,
        arms: { sh: 0.2 + p * 2.75, el: 0.25 - p * 0.15, plane: 1 },
      };
    },
    target: { joint: "shoulder", best: "max", deg: 150 },
    good: "腕が頭の上まで上がっています",
    more: "腕をもっと高く",
  },
  {
    id: "bridge",
    name: "ヒップリフト",
    en: "Glute bridge",
    tempo: 3.2,
    cue: "仰向けで膝を立て、肩から膝までが一直線になるまでお尻を持ち上げます。",
    pose: (p) => {
      const y = lerp(0.13, 0.46, p);
      // 肩は床につけたまま、骨盤だけを上げる
      const lean = Math.acos(Math.max(-1, Math.min(1, -(y - 0.13) / TORSO)));
      return {
        pelvis: [y, -0.05],
        lean,
        neck: Math.PI / 2 - lean,
        feet: both(0.14, ANKLE_Y, -0.45),
        kneePole: [0, 1, 0],
        arms: { hands: both(0.3, 0.04, -0.05), pole: [1, 0, 0] },
      };
    },
    target: { joint: "hip", best: "max", deg: 165 },
    good: "肩から膝まで一直線です",
    more: "もう少しお尻を高く",
  },
];

/** exercise: 選んでいる種目、reps: これまでの回数、angles: いまの関節角度（度）、lo / hi: 直前の1回の最小と最大 */
// manual: 0〜1 なら、時間ではなくその値の姿勢で止める（テンポ練習で自分が動かす）。-1 で自動
export const formState = {
  exercise: 0,
  manual: -1,
  reps: 0,
  angles: { knee: 180, hip: 180, elbow: 180, shoulder: 0 } as Angles,
  lo: { knee: 180, hip: 180, elbow: 180, shoulder: 180 } as Angles,
  hi: { knee: 0, hip: 0, elbow: 0, shoulder: 0 } as Angles,
};
