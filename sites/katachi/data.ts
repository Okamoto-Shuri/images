export const C = { red: "#e53a1e", yellow: "#f7c11e", blue: "#1f4fa0", black: "#111111", paper: "#f1ede4" };

export type Shape = "circle" | "rect" | "tri" | "semi";
// 形の役者たち。どの構図でも同じ10個が、位置と大きさと角度だけを変えて並び直す
export const ACTORS: { shape: Shape; color: string }[] = [
  { shape: "circle", color: C.red },
  { shape: "rect", color: C.blue },
  { shape: "tri", color: C.yellow },
  { shape: "rect", color: C.black },
  { shape: "rect", color: C.black },
  { shape: "circle", color: C.black },
  { shape: "circle", color: C.black },
  { shape: "semi", color: C.blue },
  { shape: "rect", color: C.yellow },
  { shape: "rect", color: C.red },
];

/** 8 × 8 のマスの上での [x, y, 幅, 高さ, 角度, 色（省略すると元の色）] */
type Pose = [number, number, number, number, number?, string?];
export const COMPOSITIONS: { key: string; no: string; title: string; body: string; poses: Pose[] }[] = [
  {
    key: "form",
    no: "01",
    title: "かたちは、3つからはじまる。",
    body: "円、四角、三角。予備課程の最初の半年は、この3つと、線と点だけで考えます。",
    poses: [
      [0.4, 0.8, 4.2, 4.2],
      [4.4, 3.6, 3.2, 3.2],
      [3.4, 0.2, 3.2, 2.8],
      [0, 7.3, 8, 0.32],
      [7.1, 0, 0.32, 4.4],
      [6.1, 1.3, 0.7, 0.7],
      [1.2, 6.2, 0.45, 0.45],
      [0.6, 5.4, 3.2, 1.6],
      [2.3, 6.1, 0.8, 0.8],
      [4.4, 7.72, 3.2, 0.22],
    ],
  },
  {
    key: "face",
    no: "02",
    title: "組み合わせると、顔になる。",
    body: "丸を2つ並べると、目に見える。人はかたちの中に、意味を探してしまう生きものです。",
    poses: [
      [1.5, 1.4, 5, 5, 0, C.yellow],
      [2.4, -0.1, 3.2, 1.3],
      [3.55, 3.4, 0.9, 1.1, 0, C.red],
      [1.1, 1.15, 5.8, 0.32],
      [3, 5.2, 2, 0.26],
      [2.6, 2.8, 0.75, 0.75],
      [4.65, 2.8, 0.75, 0.75],
      [1.2, 6.5, 5.6, 2.8],
      [3.6, 6.7, 0.8, 0.8, 45],
      [2.5, 2.3, 1.2, 0.18, -8],
    ],
  },
  {
    key: "chair",
    no: "03",
    title: "線を組むと、椅子になる。",
    body: "木工の工房では、同じ考え方で本物の椅子をつくります。座れるかどうかは、そのあとで確かめる。",
    poses: [
      [6.6, 0.4, 1, 1],
      [1.6, 0.9, 0.9, 4.2, -10],
      [6.2, 1.1, 1.8, 1.3, 180, C.yellow],
      [1.5, 4.6, 5, 0.38],
      [6.1, 4.6, 0.32, 3.1],
      [0.5, 7.1, 0.4, 0.4],
      [7.2, 7.1, 0.4, 0.4],
      [0.3, 7.5, 7.4, 0.5],
      [2.4, 4.05, 3, 0.5, 0, C.red],
      [1.7, 4.6, 0.32, 3.1],
    ],
  },
  {
    key: "house",
    no: "04",
    title: "積み上げると、建築になる。",
    body: "最後の2年は建築へ。四角の上に三角をのせるところから、まちの設計まで。",
    poses: [
      [6, 0.3, 1.6, 1.6, 0, C.yellow],
      [1.5, 3.6, 5, 3.9],
      [1, 1, 6, 2.6, 0, C.red],
      [0, 7.5, 8, 0.3],
      [5.2, 1.2, 0.45, 1.6],
      [5.25, 6.55, 0.22, 0.22, 0, C.yellow],
      [1.1, 0.9, 0.3, 0.3],
      [4.2, 5.2, 1.4, 0.7],
      [2.3, 4.3, 1.1, 1.1],
      [4.2, 5.9, 1.4, 1.6, 0, C.black],
    ],
  },
  {
    key: "letter",
    no: "05",
    title: "並べ替えると、文字になる。",
    body: "印刷の工房では、かたちを文字として読みます。この K も、さっきの椅子と同じ部品です。",
    poses: [
      [5.7, 5.5, 2, 2],
      [6, 0.6, 1.3, 1.3],
      [5.3, 2.6, 2.2, 1.8, 90],
      [1.2, 0.6, 1.2, 6.8],
      [2.9, 0.3, 1.1, 4.4, 38],
      [7.3, 7.4, 0.4, 0.4, 0, C.red],
      [0.3, 7.4, 0.4, 0.4],
      [0.2, 7.6, 3.6, 1.8, 0, C.yellow],
      [6.3, 4.4, 0.6, 0.6, 45],
      [2.9, 3.1, 1.1, 4.6, -38],
    ],
  },
];

export type Key = "tri" | "sq" | "ci";
export const KANDINSKY: Record<Key, string> = { tri: C.yellow, sq: C.red, ci: C.blue };
// 在校生と来場者 2,418 人の回答（架空）
export const ANSWERS: Record<Key, Record<string, number>> = {
  tri: { [C.yellow]: 61, [C.red]: 26, [C.blue]: 13 },
  sq: { [C.red]: 44, [C.blue]: 34, [C.yellow]: 22 },
  ci: { [C.blue]: 52, [C.red]: 28, [C.yellow]: 20 },
};
export const COLOR_NAME: Record<string, string> = { [C.yellow]: "黄", [C.red]: "赤", [C.blue]: "青" };

export const CURRICULUM = [
  { name: "予備課程", en: "VORKURS", from: 0, to: 2, color: C.black, body: "素材・色・かたち。全員が同じ課題に取り組む" },
  { name: "木工", en: "WOOD", from: 2, to: 5, color: C.yellow, body: "椅子を1脚、図面から仕上げまで" },
  { name: "織物", en: "TEXTILE", from: 2, to: 4, color: C.red, body: "手織り機で、色の組み合わせを試す" },
  { name: "金属", en: "METAL", from: 3, to: 6, color: C.blue, body: "照明と食器。削る、曲げる、磨く" },
  { name: "印刷", en: "PRINT", from: 4, to: 6, color: C.red, body: "活字と版画で、ポスターを刷る" },
  { name: "写真", en: "PHOTO", from: 5, to: 7, color: C.black, body: "暗室で、光とかたちを記録する" },
  { name: "建築", en: "BUILD", from: 6, to: 8, color: C.blue, body: "住宅1軒の設計と、1/20 の模型" },
];
