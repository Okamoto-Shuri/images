// サウナ → 水風呂 → 外気浴。Scene は phase（0〜2 の連続値）で景色を変える。
export const PHASES = [
  { key: "sauna", name: "サウナ", en: "Sauna", temp: 92, minutes: 8, color: "#ff7a3d", body: "ストーブの石に水をかけると、熱い蒸気が一気に降りてくる。ロウリュと呼ばれる、フィンランドの入り方です。" },
  { key: "water", name: "水風呂", en: "Cold bath", temp: 15, minutes: 1, color: "#6ec6ff", body: "地下100mから汲み上げた、15℃の井戸水。肩まで沈んで、ゆっくり息を吐く。" },
  { key: "rest", name: "外気浴", en: "Open air", temp: 24, minutes: 7, color: "#b8e0a8", body: "屋上のととのい椅子で、目を閉じる。風の音と、遠くの電車の音だけが聞こえてきます。" },
] as const;

/** phase: 0 サウナ → 1 水風呂 → 2 外気浴、loyly: ロウリュした回数（増えるたびに Scene が蒸気を上げる） */
export const totonoiState = { phase: 0, loyly: 0 };
