// データの流れの状態。Site が書き込み、Scene が毎フレーム読む。
export const SOURCES = [
  { id: "crm", name: "顧客管理", en: "CRM", perMin: 120 },
  { id: "acc", name: "会計", en: "Accounting", perMin: 40 },
  { id: "ec", name: "ECサイト", en: "E-commerce", perMin: 260 },
  { id: "ads", name: "広告", en: "Ads", perMin: 180 },
  { id: "chat", name: "チャット", en: "Chat", perMin: 90 },
  { id: "sheet", name: "スプレッドシート", en: "Sheets", perMin: 30 },
] as const;

export const DESTS = ["ダッシュボード", "データ基盤", "通知"] as const;

/** connect: パイプがつながった度合い 0〜1、active: 連携がオンになっている入力元 */
export const flowState = { connect: 0, active: SOURCES.map(() => true) };
