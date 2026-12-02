/** Site の ScrollTrigger が書き、Scene が読む。p は 0（閉じた本）〜 3（最後の見開き） */
export const bookState = { p: 0, pull: [0, 0, 0] as number[] };

export const SPREADS = [
  { title: "もりのなかの ちいさなきつね", text: "きつねの コンは、もりの いちばん おくに すんでいます。", pull: "コンを よぶ" },
  { title: "よるの うみ", text: "よるの うみで、コンは おつきさまを さがしました。", pull: "おつきさまを のぼらせる" },
  { title: "はじめての まち", text: "あさ。コンは はじめて、にんげんの まちへ でかけます。", pull: "バスを はしらせる" },
];

export const BOOKS = [
  { title: "もりのなかの ちいさなきつね", age: "3さいから", layers: ["#2f5d50", "#4f8a6b", "#e07b39"], shape: "fox", price: 2860, pages: 12 },
  { title: "くものうえの ゆうびんや", age: "0さいから", layers: ["#7fb0d8", "#f4ecdc", "#d9543f"], shape: "cloud", price: 1980, pages: 10 },
  { title: "ちかてつ たんけん", age: "6さいから", layers: ["#3a3a3a", "#e0b43a", "#7fb0d8"], shape: "train", price: 3080, pages: 16 },
  { title: "うみの そこの おしろ", age: "3さいから", layers: ["#1d2d50", "#34507a", "#f3d57a"], shape: "castle", price: 3300, pages: 14 },
  { title: "パンやさんの いちにち", age: "0さいから", layers: ["#e8b86b", "#f4ecdc", "#8a5a3c"], shape: "bread", price: 1760, pages: 10 },
  { title: "ほしを かぞえる よる", age: "6さいから", layers: ["#22335e", "#b48ad0", "#f3d57a"], shape: "star", price: 2640, pages: 18 },
] as const;

export const AGES = ["すべて", "0さいから", "3さいから", "6さいから"] as const;

export const EVENTS = [
  { date: "10/12", day: "日", title: "しかけえほんの よみきかせ", place: "森ノ書房 本店 2かい", time: "11:00" },
  { date: "10/26", day: "日", title: "とびだすカードを つくろう", place: "森ノ書房 本店 2かい", time: "14:00" },
  { date: "11/09", day: "日", title: "えほん作家と 切り絵あそび", place: "こども図書館", time: "10:30" },
];
