// Site と Scene で共有する値。React の state を経由しないので、書き換えても再レンダーは起きない。
export const nebulaState = {
  /** 星図の節に入っているほど 1。カメラが真上からの星図の視点へ移る */
  chart: 0,
  /** 選ばれた行き先の添字（順番どおり）。地球から順にたどる */
  route: [] as number[],
  /** ワープの進み具合 0〜1。0 より大きいあいだはカメラが航路をたどる */
  warp: 0,
  /** 星図でマウスが乗っている行き先（なければ -1） */
  hover: -1,
};

export function resetNebulaState() {
  nebulaState.chart = 0;
  nebulaState.route = [];
  nebulaState.warp = 0;
  nebulaState.hover = -1;
}

// 行き先の銀河内での位置。銀河は半径5の円盤で、地球は腕の途中にある
export const EARTH: [number, number, number] = [3.4, 0.05, 1.6];

export const DESTINATIONS = [
  { jp: "オリオン・ゲート", en: "ORION GATE", ly: 1344, days: 14, hue: "#7b5cff", pos: [2.2, 0.35, -1.9] as [number, number, number], body: "星が生まれる巨大な雲。窓の外で、生まれたての恒星が青く瞬きます。" },
  { jp: "ケプラー186f", en: "KEPLER-186F", ly: 582, days: 9, hue: "#3ad0ff", pos: [4.3, -0.2, -0.6] as [number, number, number], body: "地球によく似た赤い太陽の惑星。周回軌道からの夕景が人気です。" },
  { jp: "いて座A*", en: "SAGITTARIUS A*", ly: 26000, days: 22, hue: "#ffb86b", pos: [0, 0.1, 0] as [number, number, number], body: "銀河の中心にあるブラックホール。安全圏から重力レンズを観測します。" },
  { jp: "カリーナ星雲", en: "CARINA NEBULA", ly: 8500, days: 18, hue: "#ff5f7e", pos: [-2.6, 0.25, 2.4] as [number, number, number], body: "銀河でもっとも明るい星雲のひとつ。赤く燃えるガスの谷を抜けます。" },
  { jp: "アンドロメダ外縁", en: "ANDROMEDA RIM", ly: 2500000, days: 41, hue: "#ff7ad9", pos: [5.6, 1.2, -4.4] as [number, number, number], body: "となりの銀河の縁へ。天の川を外側から眺められる唯一の航路です。" },
];
