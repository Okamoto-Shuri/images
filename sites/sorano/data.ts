// Site（間取り図の SVG）と Scene（引き出した階の間仕切り）で共有する間取りデータ。

export type RoomKind = "ldk" | "room" | "wet" | "entry";

// 間取り図は 100×70 の座標で描く。rooms は [x, y, w, h, 名前, 種類]
export const PLANS = [
  {
    id: "1LDK",
    area: 48.2,
    price: 6980,
    for: "ひとり暮らし・DINKS",
    rooms: [
      [0, 0, 62, 42, "LDK 16.2帖", "ldk"],
      [62, 0, 38, 42, "洋室 6.1帖", "room"],
      [0, 42, 30, 28, "浴室", "wet"],
      [30, 42, 32, 28, "WIC", "entry"],
      [62, 42, 38, 28, "玄関", "entry"],
    ],
  },
  {
    id: "2LDK",
    area: 64.8,
    price: 9280,
    for: "ふたり暮らし・在宅ワーク",
    rooms: [
      [0, 0, 58, 44, "LDK 18.4帖", "ldk"],
      [58, 0, 42, 34, "洋室1 6.5帖", "room"],
      [58, 34, 42, 36, "洋室2 5.2帖", "room"],
      [0, 44, 28, 26, "浴室", "wet"],
      [28, 44, 30, 26, "玄関", "entry"],
    ],
  },
  {
    id: "3LDK",
    area: 78.6,
    price: 11480,
    for: "ファミリー",
    rooms: [
      [0, 0, 54, 46, "LDK 20.1帖", "ldk"],
      [54, 0, 46, 30, "主寝室 7.2帖", "room"],
      [54, 30, 23, 40, "洋室2", "room"],
      [77, 30, 23, 40, "洋室3", "room"],
      [0, 46, 26, 24, "浴室", "wet"],
      [26, 46, 28, 24, "玄関", "entry"],
    ],
  },
] as const satisfies readonly { id: string; area: number; price: number; for: string; rooms: readonly (readonly [number, number, number, number, string, RoomKind])[] }[];
