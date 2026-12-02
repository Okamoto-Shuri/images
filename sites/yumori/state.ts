// 1日の時間帯ごとの空と光の色。Scene は time（0〜3 の連続値）で隣どうしを補間する。
export const TIMES = [
  { key: "morning", label: "朝", clock: "06:30", top: "#8fb8dc", bottom: "#f6d7b4", sun: "#ffd9a8", mountain: "#6e8594", deep: "#284650", lantern: 0 },
  { key: "noon", label: "昼", clock: "12:00", top: "#3f7fc4", bottom: "#cfe5f3", sun: "#fff8ea", mountain: "#4f6d60", deep: "#1f4a52", lantern: 0 },
  { key: "evening", label: "夕", clock: "17:40", top: "#34386e", bottom: "#f0935a", sun: "#ff8f45", mountain: "#3a2d44", deep: "#2a2334", lantern: 0.6 },
  { key: "night", label: "夜", clock: "21:30", top: "#040914", bottom: "#17213b", sun: "#cdd6ff", mountain: "#070b14", deep: "#060b14", lantern: 1 },
] as const;

/** time: 0 朝 → 1 昼 → 2 夕 → 3 夜 */
// soak: 湯に浸かっている深さ 0〜1（カメラが水面の高さまで下がる） / flush: のぼせ具合 0〜1（画面が赤く揺れる）
export const yumoriState = { time: 0, soak: 0, flush: 0 };
