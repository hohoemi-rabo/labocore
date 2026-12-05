// 書類の発行者欄に載せる事業者情報（REQUIREMENTS_phase3 §4）。
//
// 発行済み・取消の書類は、発行の瞬間に RPC `issue_document` が `to_jsonb(business_settings)` で
// コピーした `documents.issuer_snapshot` から読む（あとで住所や振込先を変えても、渡した書類は変わらない）。
// 下書きはまだ固定されていないので、いまの `business_settings` を読む。
// どちらも列名が同じなので、ここで同じ形にそろえる。

import type { Json } from "@/lib/supabase/database.types";

export const ISSUER_FIELDS = [
  "owner_name",
  "postal_code",
  "address",
  "phone",
  "email",
  "bank_name",
  "bank_branch",
  "bank_account_type",
  "bank_account_number",
  "bank_account_holder",
  "invoice_registration_number",
] as const;

export type Issuer = Record<(typeof ISSUER_FIELDS)[number], string | null>;

/** business_settings の select に渡す列リスト（下書きの印刷用） */
export const ISSUER_COLUMNS = ISSUER_FIELDS.join(", ");

const EMPTY_ISSUER: Issuer = Object.fromEntries(ISSUER_FIELDS.map((f) => [f, null])) as Issuer;

/**
 * スナップショット（jsonb）や business_settings の行から発行者情報を取り出す。
 * 文字列以外・空文字は null にそろえる（jsonb は型の保証が無いため）。
 * 行が無い（事業者情報が未設定）ときは全項目 null を返す。
 */
export function toIssuer(source: Json | Partial<Record<string, unknown>> | null | undefined): Issuer {
  if (!source || typeof source !== "object" || Array.isArray(source)) return EMPTY_ISSUER;
  const record = source as Record<string, unknown>;
  const issuer = { ...EMPTY_ISSUER };
  for (const field of ISSUER_FIELDS) {
    const value = record[field];
    issuer[field] = typeof value === "string" && value.trim() ? value.trim() : null;
  }
  return issuer;
}
