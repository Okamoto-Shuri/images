// 1ページは 1000 × 1414（B判の縦横比）。コマは右上から左下へ読む順に並べる
export const PAGE = { w: 1000, h: 1414 };

export const PANELS: { pts: [number, number][]; label: string }[] = [
  { pts: [[40, 40], [960, 40], [960, 380], [40, 380]], label: "満員電車" },
  { pts: [[540, 396], [960, 396], [960, 820], [500, 820]], label: "通知" },
  { pts: [[40, 396], [524, 396], [484, 820], [40, 820]], label: "…ん？" },
  { pts: [[520, 836], [960, 836], [960, 1374], [520, 1374]], label: "第1話" },
  { pts: [[40, 836], [504, 836], [504, 1120], [40, 1160]], label: "衝撃" },
  { pts: [[40, 1176], [504, 1136], [504, 1374], [40, 1374]], label: "降りる駅" },
];

export type Genre = "お仕事" | "グルメ" | "恋愛" | "SF" | "ホラー" | "バトル" | "日常";
export const GENRES: ("すべて" | Genre)[] = ["すべて", "お仕事", "グルメ", "恋愛", "SF", "ホラー", "バトル", "日常"];

export type Motif = "demon" | "bowl" | "rocket" | "heart" | "door" | "fist" | "cat" | "bread";

export type Work = {
  id: string;
  title: string;
  author: string;
  genre: Genre;
  body: string;
  motif: Motif;
  accent: string;
  eps: number;
  readers: number;
};

export const WORKS: Work[] = [
  { id: "maou", title: "定時の魔王", author: "夜見ハル", genre: "お仕事", body: "定時で帰る魔王が、残業だらけの会社を征服しにくる。", motif: "demon", accent: "#e8322b", eps: 48, readers: 182 },
  { id: "makanai", title: "きょうのまかない", author: "丸山こむぎ", genre: "グルメ", body: "閉店後の町中華で、店主がつくる一皿を分けあう。", motif: "bowl", accent: "#f0a202", eps: 112, readers: 96 },
  { id: "rocket", title: "放課後ロケット", author: "星野トオル", genre: "SF", body: "廃部寸前の天文部が、本物のロケットを打ち上げる。", motif: "rocket", accent: "#2b59c3", eps: 31, readers: 74 },
  { id: "tsukishima", title: "となりの席の月島さん", author: "春日うらら", genre: "恋愛", body: "3年ぶりに出社したら、となりの席に初恋の人がいた。", motif: "heart", accent: "#e8322b", eps: 64, readers: 151 },
  { id: "403", title: "団地の403号室", author: "黒井ねむ", genre: "ホラー", body: "誰も住んでいない403号室から、毎晩3時にチャイムが鳴る。", motif: "door", accent: "#111111", eps: 22, readers: 58 },
  { id: "breaker", title: "解体屋ブレイカー", author: "鉄尾ゴウ", genre: "バトル", body: "崩れかけの街を、拳ひとつで守る解体屋の話。", motif: "fist", accent: "#e8322b", eps: 203, readers: 240 },
  { id: "nekokacho", title: "ねこ課長", author: "たまき", genre: "日常", body: "課長は猫。決裁は肉球。今日も会議は昼寝で終わる。", motif: "cat", accent: "#2b59c3", eps: 340, readers: 133 },
  { id: "shiokaze", title: "潮風ベーカリー", author: "浜辺ミナ", genre: "グルメ", body: "海辺の町のパン屋に、焼きあがりを待つ人が集まる。", motif: "bread", accent: "#f0a202", eps: 57, readers: 41 },
];

export type SfxStyle = "impact" | "ominous" | "heart" | "silence";
export const SFX_STYLES: { key: SfxStyle; name: string; body: string }[] = [
  { key: "impact", name: "衝撃", body: "太く黒く、ぶつかってくる" },
  { key: "ominous", name: "不穏", body: "震えながら、せまってくる" },
  { key: "heart", name: "ときめき", body: "はずんで、ふわっと浮く" },
  { key: "silence", name: "静寂", body: "細く、ほとんど何もない" },
];
export const SFX_PRESETS: { text: string; style: SfxStyle }[] = [
  { text: "ドドドド", style: "impact" },
  { text: "ゴゴゴゴ", style: "ominous" },
  { text: "キュン", style: "heart" },
  { text: "シーン", style: "silence" },
  { text: "バーン！", style: "impact" },
  { text: "ざわ…", style: "ominous" },
];

export const PLANS = [
  { key: "free", name: "無料", monthly: 0, body: ["毎朝7時に、各作品1話ずつ無料", "広告つき"], shout: false },
  { key: "std", name: "スタンダード", monthly: 480, body: ["広告なし", "最新話を3話先まで読める"], shout: false },
  { key: "all", name: "読み放題", monthly: 980, body: ["全12,480作品が読み放題", "オフライン保存", "先読み・広告なし"], shout: true },
] as const;

export const FAQ = [
  { q: "無料でどこまで読めますか？", a: "毎朝7時に、すべての作品で1話ずつ無料になります。待てば最終話まで、お金をかけずに読めます。" },
  { q: "電車の中で、電波がなくても読めますか？", a: "読み放題プランでは、作品をスマホに保存できます。地下鉄やトンネルの中でも読めます。" },
  { q: "片手で読めますか？", a: "コマ送りモードにすると、1コマずつ画面いっぱいに表示されます。親指で画面の右か左をタップするだけで進みます。" },
  { q: "解約はいつでもできますか？", a: "いつでもアプリの設定から解約できます。解約後も、期間の終わりまでは読めます。" },
];
