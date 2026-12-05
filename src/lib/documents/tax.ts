// 消費税の表示（REQUIREMENTS_phase3 §3「税の扱い」）。印刷とプレビューで共用する。
//
// 金額はすべて税込の円・整数で持ち、税額は保存しない（印刷時にここで導出する）。
// モードは発行時に `documents.tax_mode` へ固定される。下書きのプレビューだけは
// まだ固定されていないので、現在の事業者情報から `currentTaxMode` で求める。

/** DB の `documents.tax_mode` の CHECK と同じ値。 */
export const TAX_MODES = ["exempt", "qualified"] as const;
export type TaxMode = (typeof TAX_MODES)[number];

/** 適格請求書の税率（軽減税率 8% はスコープ外） */
export const TAX_RATE_PERCENT = 10;

export type TaxBreakdown =
  /** 免税: 合計金額のみ。内訳・登録番号は出さない */
  | { mode: "exempt"; total: number }
  /** 適格: 「10%対象 ¥taxableTotal（うち消費税 ¥tax）」 */
  | { mode: "qualified"; total: number; taxableTotal: number; tax: number };

/**
 * 税込合計から表示用の内訳を出す。
 * 適格のときの税額は floor(total × 10 / 110)（書類ごと・税率ごとに1回の端数処理）。
 */
export function taxBreakdown(total: number, mode: TaxMode): TaxBreakdown {
  if (mode === "exempt") return { mode, total };
  const tax = Math.floor((total * TAX_RATE_PERCENT) / (100 + TAX_RATE_PERCENT));
  return { mode, total, taxableTotal: total, tax };
}

/**
 * 事業者情報の登録番号から、いま発行したらどのモードになるかを返す。
 * DB の `issue_document()` が発行時に行う判定と同じ（登録番号があれば適格）。
 */
export function currentTaxMode(
  invoiceRegistrationNumber: string | null | undefined,
): TaxMode {
  return invoiceRegistrationNumber ? "qualified" : "exempt";
}
