// 明細の単位。自由入力（DB に CHECK は無い）で、ここは入力の候補と初期値だけを持つ。

/** 新しい明細行の初期値。時間契約でない仕事は「1式」と書くのが慣例（チケット41） */
export const DEFAULT_UNIT = "式";

export const UNIT_SUGGESTIONS = [DEFAULT_UNIT, "時間", "回", "ページ", "か月"] as const;
