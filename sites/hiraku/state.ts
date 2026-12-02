// 部署。Scene のノードの色と、Site の職種の絞り込みで共有する。
export const DEPTS = [
  { id: "eng", name: "エンジニアリング", color: "#ff6a3d" },
  { id: "design", name: "デザイン", color: "#3d7bff" },
  { id: "sales", name: "セールス", color: "#1c1c1c" },
  { id: "corp", name: "コーポレート", color: "#2bb673" },
] as const;

export type DeptId = (typeof DEPTS)[number]["id"];

/** assemble: 散らばったノードが組織図にまとまる度合い 0〜1、dept: 強調する部署（null なら全体） */
export const hirakuState = { assemble: 0, dept: null as DeptId | null, me: null as null | { dept: number; side: number; name: string } };
// me: 「組織に加わる」で入れた自分のノード。部署の添字と、チーム（-1 / 1）と、ラベルに出す名前
