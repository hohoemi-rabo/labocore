import { z } from "zod";

// Server Action で使うフォーム関連の共通ヘルパ。
// classes / closed-days / students / records の actions.ts で同じものを重複させないための単一の置き場。

/**
 * Zod の issues をフィールド別（最初の1件）に集約する。
 * `error.flatten()` はバージョン差異があるため path[0] で手動集約する。
 */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/** 任意テキストは空文字を null に（DB では未入力を null で持つ）。 */
export const nullIfEmpty = (v: string | undefined | null) =>
  v && v.trim() !== "" ? v.trim() : null;

// ---- 任意項目の Zod スキーマ（事業者情報・取引先で共用） ----
// 空欄を許し、形の検査は入力があるときだけ行う（保存時に nullIfEmpty で null 化する前提）。

export const optionalText = z.string().trim();

export const optionalMatching = (re: RegExp, message: string) =>
  optionalText.refine((v) => v === "" || re.test(v), message);

export const optionalPostalCode = optionalMatching(
  /^\d{3}-?\d{4}$/,
  "郵便番号は 123-4567 の形で入力してください",
);

export const optionalPhone = optionalMatching(
  /^[\d-]+$/,
  "電話番号は数字とハイフンで入力してください",
);

export const optionalEmail = optionalMatching(
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  "メールアドレスの形が正しくありません",
);
