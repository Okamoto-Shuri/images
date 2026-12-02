import { Canvas, type Grid } from "./pixel";

// 駄菓子のドット絵（16 × 16）。形を塗ってから、最後に黒で縁どる

const S = () => new Canvas(16, 16);

export type Item = { id: string; name: string; price: number; body: string; grid: Grid; atari?: number };

export const ITEMS: Item[] = [
  {
    id: "saku",
    name: "さくさく棒",
    price: 10,
    body: "コーンの棒。めんたい味がいちばん人気",
    grid: S().rect(5, 1, 6, 14, "c").rect(5, 5, 6, 5, "a").rect(7, 6, 2, 3, "8").rect(6, 2, 1, 12, "7").px(10, 1, ".").px(5, 1, ".").px(5, 14, ".").px(10, 14, ".").outline().done(),
  },
  {
    id: "ramune",
    name: "ラムネ",
    price: 80,
    body: "ビー玉で栓をした炭酸。冷蔵庫でキンキン",
    grid: S().rect(6, 1, 4, 3, "c").rect(5, 4, 6, 2, "c").rect(4, 6, 8, 9, "c").circ(7.5, 4.5, 1, "7").rect(4, 10, 8, 2, "7").rect(5, 7, 1, 7, "7").outline().done(),
  },
  {
    id: "kinako",
    name: "きなこ棒",
    price: 10,
    body: "先が赤いと、もう1本。",
    atari: 0.25,
    grid: S()
      .rect(5, 1, 6, 9, "4")
      .rows(5, 1, ["f.f.f.", ".f.f.f", "f.f.f.", ".f.f.f", "f.f.f.", ".f.f.f", "f.f.f.", ".f.f.f", "f.f.f."])
      .rect(7, 10, 2, 5, "f")
      .px(7, 14, "8")
      .px(8, 14, "8")
      .outline()
      .done(),
  },
  {
    id: "ice",
    name: "ソーダ棒アイス",
    price: 60,
    body: "棒に「あたり」の焼き印があれば、もう1本",
    atari: 0.2,
    grid: S().rect(4, 1, 8, 10, "c").px(4, 1, ".").px(11, 1, ".").rect(5, 2, 1, 5, "7").rect(9, 6, 2, 4, "1").rect(7, 11, 2, 4, "f").outline().done(),
  },
  {
    id: "choco",
    name: "ごえんチョコ",
    price: 5,
    body: "ご縁がありますように。金色の包み",
    grid: S().circ(7.5, 7.5, 6.5, "a").circ(7.5, 7.5, 4.8, "9").circ(7.5, 7.5, 2.2, "a").rect(5, 3, 2, 1, "7").outline().done(),
  },
  {
    id: "gum",
    name: "あたりガム",
    price: 10,
    body: "4粒入り。1粒だけ、すっぱい",
    atari: 0.25,
    grid: S().rect(2, 4, 12, 8, "e").rect(2, 7, 12, 2, "8").rows(3, 5, ["7..7..7..7", "", "", "", "", "7..7..7..7"]).outline().done(),
  },
  {
    id: "ika",
    name: "すっぱイカ",
    price: 30,
    body: "酢につけたイカ。噛むほど、すっぱい",
    grid: S()
      .rect(5, 1, 6, 7, "8")
      .px(5, 1, ".")
      .px(10, 1, ".")
      .rect(6, 4, 1, 2, "7")
      .rect(9, 4, 1, 2, "7")
      .px(6, 5, "0")
      .px(9, 5, "0")
      .rect(4, 8, 8, 1, "8")
      .rect(4, 9, 1, 5, "8")
      .rect(6, 9, 1, 6, "8")
      .rect(9, 9, 1, 6, "8")
      .rect(11, 9, 1, 5, "8")
      .outline()
      .done(),
  },
  {
    id: "senbei",
    name: "ソースせんべい",
    price: 20,
    body: "ソースと梅ジャムを、自分でぬる",
    grid: S().circ(7.5, 7.5, 6.5, "f").circ(7.5, 7.5, 5, "4").rows(4, 4, ["..b...", "b...b.", "...b..", ".b...b", "...b.."]).outline().done(),
  },
  {
    id: "mochi",
    name: "フルーツ餅",
    price: 20,
    body: "つまようじで刺して食べる、6粒入り",
    grid: S()
      .rect(2, 5, 12, 8, "7")
      .rect(3, 6, 3, 3, "e")
      .rect(6, 6, 4, 3, "a")
      .rect(10, 6, 3, 3, "b")
      .rect(3, 9, 3, 3, "9")
      .rect(6, 9, 4, 3, "e")
      .rect(10, 9, 3, 3, "a")
      .rect(12, 1, 1, 5, "f")
      .outline()
      .done(),
  },
  {
    id: "juice",
    name: "粉ジュース",
    price: 30,
    body: "水にとかすと、メロンソーダになる",
    grid: S().rect(4, 2, 8, 12, "b").rows(4, 1, ["7.7.7.7."]).circ(7.5, 8, 2.5, "7").circ(7.5, 8, 1.2, "3").outline().done(),
  },
  {
    id: "wata",
    name: "わたあめ",
    price: 100,
    body: "袋の絵は、毎月ちがうキャラクター",
    grid: S().circ(8, 6, 4.5, "e").circ(4.5, 7, 3, "e").circ(11.5, 7, 3, "e").rect(5, 4, 2, 1, "7").rect(7, 10, 2, 5, "f").outline().done(),
  },
  {
    id: "hoshi",
    name: "ほしのこ麺",
    price: 30,
    body: "そのままかじる、ちいさいラーメン",
    grid: S()
      .rect(3, 2, 10, 12, "9")
      .rows(4, 1, ["7.7.7.7.7."])
      .rows(4, 7, ["aa.aa.aa", ".aa.aa.a", "aa.aa.aa"])
      .rows(7, 3, [".a.", "aaa", ".a."])
      .outline()
      .done(),
  },
];

// マップのタイル（16 × 16）
const T = () => new Canvas(16, 16);
export const TILES: Record<string, Grid> = {
  grass: T().rect(0, 0, 16, 16, "3").rows(2, 3, ["b", "", "", "", "", "", "", "", "", ""]).px(10, 6, "b").px(11, 5, "b").px(4, 12, "b").px(13, 13, "b").done(),
  road: T().rect(0, 0, 16, 16, "5").px(3, 4, "6").px(11, 9, "6").px(7, 13, "6").done(),
  roadline: T().rect(0, 0, 16, 16, "5").rect(0, 7, 6, 2, "7").rect(10, 7, 6, 2, "7").done(),
  walk: T().rect(0, 0, 16, 16, "6").rect(0, 0, 16, 1, "d").rect(0, 8, 16, 1, "d").rect(8, 0, 1, 8, "d").rect(0, 8, 1, 8, "d").done(),
  water: T().rect(0, 0, 16, 16, "1").rows(2, 4, ["cc....cc", "", "", "", "....cc"]).rows(6, 11, ["cc"]).done(),
  tree: T().rect(0, 0, 16, 16, "3").circ(7.5, 6.5, 6, "b").circ(7.5, 7, 5, "3").circ(6, 5, 2, "b").rect(7, 12, 2, 4, "4").done(),
  flower: T().rect(0, 0, 16, 16, "3").rows(3, 4, ["e.", "", "", "....a", "", "", ".e", "", ".......e"]).done(),
  fence: T().rect(0, 0, 16, 16, "3").rect(0, 6, 16, 2, "f").rect(0, 11, 16, 2, "f").rect(2, 4, 2, 11, "7").rect(10, 4, 2, 11, "7").done(),
  roof: T().rect(0, 0, 16, 16, "2").rect(0, 0, 16, 1, "8").rows(0, 4, ["2e2e2e2e2e2e2e2e"]).rows(0, 9, ["e2e2e2e2e2e2e2e2"]).rect(0, 15, 16, 1, "0").done(),
  wall: T().rect(0, 0, 16, 16, "f").rect(3, 4, 5, 5, "c").rect(3, 4, 5, 1, "7").rect(0, 15, 16, 1, "4").done(),
  door: T().rect(0, 0, 16, 16, "f").rect(4, 3, 8, 13, "4").px(10, 10, "a").done(),
  shoproof: T().rect(0, 0, 16, 16, "1").rect(0, 12, 16, 4, "7").rect(0, 12, 4, 4, "8").rect(8, 12, 4, 4, "8").done(),
  shopfront: T().rect(0, 0, 16, 16, "4").rect(1, 1, 14, 9, "c").rows(2, 2, ["a.8.e.b.a.", ".9.c.a.8.e"]).rect(0, 10, 16, 6, "4").rect(2, 11, 3, 4, "8").rect(11, 11, 3, 4, "8").done(),
  shopdoor: T().rect(0, 0, 16, 16, "4").rect(2, 0, 12, 7, "c").rect(2, 0, 3, 7, "1").rect(6, 0, 4, 7, "1").rect(11, 0, 3, 7, "1").rect(2, 7, 12, 9, "5").done(),
  station: T().rect(0, 0, 16, 16, "6").rect(0, 0, 16, 5, "1").rect(2, 7, 4, 5, "c").rect(10, 7, 4, 5, "c").rect(0, 15, 16, 1, "5").done(),
  sign: T().rect(0, 0, 16, 16, "3").rect(2, 3, 12, 6, "4").rect(3, 4, 10, 4, "f").rect(7, 9, 2, 6, "4").done(),
  vending: T().rect(0, 0, 16, 16, "6").rect(3, 1, 10, 14, "8").rect(4, 2, 8, 6, "7").rows(5, 3, ["c.b.a", "", "e.9.c"]).rect(4, 11, 8, 2, "0").done(),
};

// 主人公（2コマで足踏み）と、店のおばあちゃん、ねこ
const kid = (step: boolean) =>
  new Canvas(16, 16)
    .rect(4, 1, 8, 3, "8")
    .rect(3, 3, 11, 1, "8")
    .rect(4, 4, 8, 5, "f")
    .rect(5, 5, 1, 2, "0")
    .rect(10, 5, 1, 2, "0")
    .rect(4, 9, 8, 4, "c")
    .rect(3, 9, 1, 3, "f")
    .rect(12, 9, 1, 3, "f")
    .rect(5, 13, 2, step ? 2 : 3, "1")
    .rect(9, 13, 2, step ? 3 : 2, "1")
    .outline()
    .done();
export const KID = [kid(false), kid(true)];

export const OBA = new Canvas(16, 16)
  .circ(7.5, 3, 2.5, "6")
  .rect(4, 4, 8, 5, "f")
  .rect(5, 6, 2, 1, "0")
  .rect(9, 6, 2, 1, "0")
  .rect(6, 8, 4, 1, "4")
  .rect(3, 9, 10, 6, "d")
  .rect(5, 9, 6, 6, "7")
  .outline()
  .done();

export const CAT = new Canvas(16, 16)
  .rect(3, 8, 10, 6, "9")
  .rect(3, 5, 5, 4, "9")
  .px(3, 4, "9")
  .px(7, 4, "9")
  .px(4, 6, "0")
  .px(6, 6, "0")
  .rect(12, 6, 2, 3, "9")
  .rows(8, 9, ["4.4", "4.4"])
  .outline()
  .done();

export const HEART = new Canvas(9, 8).rows(0, 0, [".88...88.", "8878.8888", "887888888", "888888888", ".8888888.", "..88888..", "...888...", "....8...."]).done();
export const COIN = new Canvas(8, 8).circ(3.5, 3.5, 3.5, "a").circ(3.5, 3.5, 2, "9").px(3, 2, "7").outline().done();
