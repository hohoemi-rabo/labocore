"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { nullIfEmpty, toFieldErrors } from "@/lib/form";

// 空欄を許す任意項目。形の検査は入力があるときだけ行う（保存時に nullIfEmpty で null 化）。
const optionalText = z.string().trim();
const optionalMatching = (re: RegExp, message: string) =>
  optionalText.refine((v) => v === "" || re.test(v), message);

const businessSchema = z.object({
  owner_name: z.string().trim().min(1, "氏名を入力してください"),
  postal_code: optionalMatching(
    /^\d{3}-?\d{4}$/,
    "郵便番号は 123-4567 の形で入力してください",
  ),
  address: optionalText,
  phone: optionalMatching(
    /^[\d-]+$/,
    "電話番号は数字とハイフンで入力してください",
  ),
  email: optionalMatching(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    "メールアドレスの形が正しくありません",
  ),
  bank_name: optionalText,
  bank_branch: optionalText,
  // DB の CHECK（普通・当座）と同じ。未設定は空文字で来る
  bank_account_type: z.enum(["", "普通", "当座"], {
    error: "口座の種類を選んでください",
  }),
  bank_account_number: optionalMatching(
    /^\d+$/,
    "口座番号は数字だけで入力してください",
  ),
  bank_account_holder: optionalText,
  // 「T1234-5678-…」のように区切って打っても通るよう、空白とハイフンを除いて大文字に揃えてから検査する。
  // DB の CHECK（^T[0-9]{13}$）と同じ形。
  invoice_registration_number: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
    .refine(
      (v) => v === "" || /^T\d{13}$/.test(v),
      "登録番号は T と13桁の数字で入力してください（例: T1234567890123）",
    ),
});

export type BusinessFormState = {
  fieldErrors?: Record<string, string>;
  formError?: string;
  /** 保存に成功した時刻。同じ内容で2回保存しても完了表示が出直すよう、真偽値ではなく値を変える */
  savedAt?: number;
};

const FIELDS = [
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

export async function updateBusinessSettings(
  _prevState: BusinessFormState,
  formData: FormData,
): Promise<BusinessFormState> {
  const parsed = businessSchema.safeParse(
    Object.fromEntries(
      FIELDS.map((key) => [key, String(formData.get(key) ?? "")]),
    ),
  );
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const d = parsed.data;
  const supabase = await createClient();
  // business_settings は id=1 の1行だけ（31 で初期行を投入済み）。行を作らず更新だけする。
  const { data, error } = await supabase
    .from("business_settings")
    .update({
      owner_name: d.owner_name,
      postal_code: nullIfEmpty(d.postal_code),
      address: nullIfEmpty(d.address),
      phone: nullIfEmpty(d.phone),
      email: nullIfEmpty(d.email),
      bank_name: nullIfEmpty(d.bank_name),
      bank_branch: nullIfEmpty(d.bank_branch),
      bank_account_type: nullIfEmpty(d.bank_account_type),
      bank_account_number: nullIfEmpty(d.bank_account_number),
      bank_account_holder: nullIfEmpty(d.bank_account_holder),
      invoice_registration_number: nullIfEmpty(d.invoice_registration_number),
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id");
  if (error) {
    return { formError: "保存に失敗しました。時間をおいて再度お試しください。" };
  }
  // RLS で弾かれた・行が無いときはエラーにならず 0 行で返る。黙って「保存しました」と言わない。
  if (!data || data.length === 0) {
    return {
      formError:
        "事業者情報の行が見つかりませんでした。再ログインしてからお試しください。",
    };
  }

  // 発行済みの書類は issuer_snapshot を見るので変わらない。
  // 下書きのプレビュー・印刷は現在の事業者情報を読むため、/documents 配下も古い表示を残さない。
  revalidatePath("/settings/business");
  revalidatePath("/documents", "layout");
  return { savedAt: Date.now() };
}
