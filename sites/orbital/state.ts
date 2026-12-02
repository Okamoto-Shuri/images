export type PartKey = "camera" | "panels" | "dish" | "tracker" | "thruster" | "bus";

export type Part = {
  key: PartKey;
  no: string;
  name: string;
  en: string;
  body: string;
  specs: [string, string][];
  /** ラベルを置く位置（機体の座標） */
  anchor: [number, number, number];
  /** クリックしたときのカメラ位置（機体の座標） */
  view: [number, number, number];
};

export const PARTS: Part[] = [
  {
    key: "camera",
    no: "01",
    name: "光学カメラ",
    en: "Optical payload",
    body: "口径30cmの反射望遠鏡を、地球を向く底面に積んでいます。高度500kmから、地上の0.8mを見分けられます。",
    specs: [
      ["地上分解能", "0.8m"],
      ["観測幅", "12km"],
      ["バンド数", "4"],
    ],
    anchor: [0, -1.05, 0.1],
    view: [1.6, -2.2, 2.2],
  },
  {
    key: "panels",
    no: "02",
    name: "太陽電池パドル",
    en: "Solar array",
    body: "左右に3枚ずつ。打ち上げのときは本体に畳まれていて、軌道に乗ってから開きます。",
    specs: [
      ["発電量", "480W"],
      ["変換効率", "30%"],
      ["展開後の幅", "8.4m"],
    ],
    anchor: [2.6, 0.25, 0.46],
    view: [3.4, 2.2, 3.6],
  },
  {
    key: "dish",
    no: "03",
    name: "Xバンドアンテナ",
    en: "X-band antenna",
    body: "撮った画像を地上局へ送るパラボラ。日本の上空を通る約8分のあいだに、120GBを下ろします。",
    specs: [
      ["通信速度", "2Gbps"],
      ["口径", "0.6m"],
      ["地上局", "4か所"],
    ],
    anchor: [0, 1.35, 0.25],
    view: [1.4, 2.6, 2.2],
  },
  {
    key: "tracker",
    no: "04",
    name: "スタートラッカー",
    en: "Star tracker",
    body: "星空を撮って、星の並びから機体の向きを知るカメラ。0.001度の単位で、向きを合わせます。",
    specs: [
      ["精度", "3秒角"],
      ["搭載数", "2基"],
      ["更新", "10Hz"],
    ],
    anchor: [0.3, 0.55, -0.72],
    view: [1.6, 1.2, -2.4],
  },
  {
    key: "thruster",
    no: "05",
    name: "推進系",
    en: "Propulsion",
    body: "水を温めて噴き出すスラスタ。高度を保つのと、運用が終わったあと大気圏へ落とすのに使います。",
    specs: [
      ["推進剤", "水 8kg"],
      ["推力", "10mN"],
      ["設計寿命", "7年"],
    ],
    anchor: [-0.25, -0.5, -0.75],
    view: [-1.8, -0.6, -2.6],
  },
  {
    key: "bus",
    no: "06",
    name: "バス（本体）",
    en: "Spacecraft bus",
    body: "電源、通信、姿勢制御の機器を詰めた本体。宇宙の寒さと日差しから守るため、金色の多層断熱材で包んでいます。",
    specs: [
      ["質量", "180kg"],
      ["寸法", "1.0×1.0×1.3m"],
      ["設計寿命", "7年"],
    ],
    anchor: [-0.51, 0.1, 0.2],
    view: [-2.6, 1.2, 2.6],
  },
];

// 軌道の計算に使う定数（km, 秒）
export const MU = 398600.4418;
export const R_EARTH = 6371;
/** 高度 h km の円軌道の周期（秒）と速度（km/s） */
export const period = (h: number) => 2 * Math.PI * Math.sqrt(Math.pow(R_EARTH + h, 3) / MU);
export const speed = (h: number) => Math.sqrt(MU / (R_EARTH + h));
