// 書類の明細金額の計算（REQUIREMENTS_phase3 §3「明細」）。
// クライアント（明細エディタの即時計算）・サーバー（保存時の再計算）・印刷（36）で共用する純関数。
//
// 金額はすべて税込の円・整数。金額 = 数量 × 単価、1円未満切り捨て。
//
// 数量は小数2桁まで（numeric(10,2)）なので、浮動小数点のまま掛けると 1.15 × 3000 = 3449.999… となり
// 切り捨てで1円ずれる。数量を「100分の1単位の整数」に直してから整数どうしで掛ける。
//
// 「切り捨て」は**0 に向かって**丸める（Math.trunc）。値引き行（マイナス単価）を floor で丸めると
// 値引きが1円大きくなるため、絶対値を切り捨てる形にそろえる。

/** 数量の上限（numeric(10,2) に収まり、かつ 1 行の金額が int を超えない範囲で現実的な値） */
export const MAX_QUANTITY = 9999.99;
/** 単価の絶対値の上限（円） */
export const MAX_UNIT_PRICE = 9_999_999;
/** 1 行・合計の絶対値の上限（円）。DB の int（約21億）に十分な余裕を持たせる */
export const MAX_AMOUNT = 999_999_999;
/** 明細の行数の上限（印刷は目安15行で改ページする。それ以上は実用上ありえない） */
export const MAX_ITEMS = 50;

export type AmountLine = { quantity: number; unitPrice: number };

/** 数量を 100 分の 1 単位の整数にする（1.5 → 150）。小数3桁目以降は丸める */
function toHundredths(quantity: number): number {
  return Math.round(quantity * 100);
}

/** 1 行の金額（円・整数）。数量 × 単価、1円未満は 0 に向かって切り捨て */
export function lineAmount({ quantity, unitPrice }: AmountLine): number {
  const raw = toHundredths(quantity) * unitPrice; // 円 × 100
  // 0 に -0 を返さない（表示で "-0" にならないように）
  return Math.trunc(raw / 100) || 0;
}

/** 書類の合計金額（各行の切り捨て後の金額の和） */
export function documentTotal(lines: readonly AmountLine[]): number {
  return lines.reduce((sum, line) => sum + lineAmount(line), 0);
}
