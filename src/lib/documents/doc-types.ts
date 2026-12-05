// 書類の種別・状態・支払方法の定義（REQUIREMENTS_phase3 §3・§4）。
// DB の CHECK（documents.doc_type / status / payment_method）と同じ値の単一の置き場。
// 表示名はアプリ側だけが持つ（DB には英字キーで入る）。

import { addMonthsClamped, endOfMonth } from "@/lib/format";

export const DOC_TYPES = ["quote", "invoice", "receipt"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  quote: "見積書",
  invoice: "請求書",
  receipt: "領収書",
};

export function isDocType(value: unknown): value is DocType {
  return (DOC_TYPES as readonly unknown[]).includes(value);
}

export const DOC_STATUSES = ["draft", "issued", "void"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

export const DOC_STATUS_LABELS: Record<DocStatus, string> = {
  draft: "下書き",
  issued: "発行済み",
  void: "取消",
};

export function isDocStatus(value: unknown): value is DocStatus {
  return (DOC_STATUSES as readonly unknown[]).includes(value);
}

export const PAYMENT_METHODS = ["cash", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "現金",
  bank_transfer: "振込",
};

/**
 * 種別ごとの日付欄。見積=有効期限・請求=お支払期限（どちらも `due_date`）/ 領収=受領日（`paid_date`）。
 * 欄の名前（ラベル）と、発行日からの既定値の出し方を一緒に持つ。
 */
export const DOC_DATE_FIELDS: Record<
  DocType,
  { column: "due_date" | "paid_date"; label: string; defaultFrom: (issueDate: string) => string }
> = {
  // 発行日から1か月（月末の繰り上がりは月末に丸める: 1/31 → 2/28）
  quote: { column: "due_date", label: "有効期限", defaultFrom: (d) => addMonthsClamped(d, 1) },
  // 翌月末
  invoice: { column: "due_date", label: "お支払期限", defaultFrom: (d) => endOfMonth(addMonthsClamped(d, 1)) },
  // 受領日は発行日と同じ日（新規作成時は今日）
  receipt: { column: "paid_date", label: "受領日", defaultFrom: (d) => d },
};

/** 領収書の但し書きが空のときに使う文言（「{件名}代として」） */
export function defaultReceiptNote(subject: string | null | undefined): string {
  const s = subject?.trim();
  return s ? `${s}代として` : "";
}

/**
 * 新しい下書きの日付欄の既定値（新規作成・変換・複製で共用）。
 * 発行日は呼び出し側が渡す（通常は今日 JST）。
 */
export function draftDates(docType: DocType, issueDate: string) {
  const field = DOC_DATE_FIELDS[docType];
  const value = field.defaultFrom(issueDate);
  return {
    issue_date: issueDate,
    due_date: field.column === "due_date" ? value : null,
    paid_date: field.column === "paid_date" ? value : null,
  };
}

/**
 * 発行済みの書類から変換できる先（見積 → 請求・領収 / 請求 → 領収）。
 * 逆向き（請求 → 見積など）は業務上ないので出さない。同じ種別への写しは「複製」で行う。
 */
export const CONVERT_TARGETS: Record<DocType, readonly DocType[]> = {
  quote: ["invoice", "receipt"],
  invoice: ["receipt"],
  receipt: [],
};

/** 領収書で収入印紙が要る金額（紙で渡す場合。REQUIREMENTS_phase3 §7） */
export const REVENUE_STAMP_THRESHOLD = 50_000;

/** 書類を短く指す表示（「見積書 Q2026-001」。未発行なら「見積書（下書き）」） */
export function docRefLabel(ref: { doc_type: string; doc_number: string | null }): string {
  const type = isDocType(ref.doc_type) ? DOC_TYPE_LABELS[ref.doc_type] : ref.doc_type;
  return ref.doc_number ? `${type} ${ref.doc_number}` : `${type}（下書き）`;
}
