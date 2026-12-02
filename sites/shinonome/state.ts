// 回廊に並ぶ作品。Scene はシェーダーで絵を描き、Site はキャプションを表示する。
// style: 0 色面 / 1 マーブリング / 2 波紋 / 3 格子
export const ARTWORKS = [
  { title: "夜明け前の三層", artist: "篠原 透", year: 1972, medium: "油彩、カンヴァス", style: 0, palette: ["#1d2a4d", "#c46b7a", "#e8b25c"] },
  { title: "水の記憶", artist: "オルガ・ベルク", year: 1988, medium: "アクリル、紙", style: 1, palette: ["#0e4b4f", "#7cc6b8", "#f2ead8"] },
  { title: "波紋 No.7", artist: "三輪 静", year: 1965, medium: "岩絵具、麻紙", style: 2, palette: ["#1b1f4a", "#6a74c9", "#f1eee6"] },
  { title: "格子の庭", artist: "ルイ・マルタン", year: 1931, medium: "油彩、板", style: 3, palette: ["#d6a441", "#151515", "#b8412f"] },
  { title: "東雲", artist: "篠原 透", year: 1979, medium: "油彩、カンヴァス", style: 0, palette: ["#4a2b5e", "#e0707a", "#f7b267"] },
  { title: "霧の森", artist: "久住 野乃", year: 2004, medium: "ミクストメディア", style: 1, palette: ["#27352c", "#8fa38f", "#dfe3da"] },
  { title: "月の輪", artist: "三輪 静", year: 1970, medium: "金箔、岩絵具", style: 2, palette: ["#121212", "#8a6d2f", "#e6c878"] },
  { title: "都市の譜面", artist: "エレン・ホワイト", year: 1958, medium: "グアッシュ、紙", style: 3, palette: ["#1f4e9c", "#f4f1ea", "#101820"] },
] as const;

/** walk: 回廊を歩いた進み具合 0〜1（Site の ScrollTrigger が書き込み、Scene が読む） */
export const museumState = {
  walk: 0,
  /** アトリエの節に入っているほど 1。カメラが回廊の突き当たりへ行き、正面の絵があなたの作品になる */
  atelier: 0,
  /** アトリエで描いている絵（画風・3色・偶然の種） */
  mine: { style: 1, a: "#1d2a4d", b: "#e0707a", c: "#f7b267", seed: 3 },
};

/** 1作品ぶんの奥行き */
export const SPACING = 5;
