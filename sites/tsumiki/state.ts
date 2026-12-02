export type Shape = "cube" | "plank" | "pillar" | "roof" | "ball";

export type Block = { id: number; shape: Shape; color: string; x: number; z: number; y?: number };

export const SHAPES: { key: Shape; name: string }[] = [
  { key: "cube", name: "しかく" },
  { key: "plank", name: "いた" },
  { key: "pillar", name: "はしら" },
  { key: "roof", name: "やね" },
  { key: "ball", name: "たま" },
];

export const COLORS = [
  { key: "#e2c79b", name: "白木" },
  { key: "#e4572e", name: "あか" },
  { key: "#2e6fdb", name: "あお" },
  { key: "#f2b705", name: "きいろ" },
  { key: "#3a9d5d", name: "みどり" },
];

/** Scene が毎フレーム書き込み、Site が読む値。height は静止している積み木のいちばん高い位置（m） */
/** shake: 耐震テストで床をゆらす振幅（m）、floorX: いまの床のずれ（地震計の表示用） */
export const tsumikiState = { height: 0, sound: false, shake: 0, floorX: 0 };
