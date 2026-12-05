"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { nullIfEmpty, optionalText, toFieldErrors } from "@/lib/form";
import { revalidateDocuments } from "@/lib/revalidate";
import { todayJst } from "@/lib/format";
import { BRAND_IDS } from "@/lib/documents/brands";
import { HONORIFICS } from "@/lib/documents/honorifics";
import {
  DOC_DATE_FIELDS,
  DOC_TYPES,
  PAYMENT_METHODS,
  isDocType,
} from "@/lib/documents/doc-types";
import {
  MAX_AMOUNT,
  MAX_ITEMS,
  MAX_QUANTITY,
  MAX_UNIT_PRICE,
  documentTotal,
  lineAmount,
} from "@/lib/documents/amount";

const GENERIC_ERROR = "保存に失敗しました。時間をおいて再度お試しください。";

// ---- 新規作成（種別とブランドを選んで下書きを作る） ----

export type CreateDocumentState = { formError?: string };

const createSchema = z.object({
  doc_type: z.enum(DOC_TYPES, { error: "書類の種類を選んでください" }),
  brand: z.enum(BRAND_IDS, { error: "ブランドを選んでください" }),
});

export async function createDocumentDraft(
  _prevState: CreateDocumentState,
  formData: FormData,
): Promise<CreateDocumentState> {
  const parsed = createSchema.safeParse({
    doc_type: formData.get("doc_type"),
    brand: formData.get("brand"),
  });
  if (!parsed.success) {
    return { formError: parsed.error.issues[0]?.message ?? GENERIC_ERROR };
  }

  const { doc_type, brand } = parsed.data;
  const issueDate = todayJst();
  const dateField = DOC_DATE_FIELDS[doc_type];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .insert({
      doc_type,
      brand,
      // 宛名は NOT NULL。下書きの段階では空で始め、発行前（35）に必須チェックする
      recipient_name: "",
      issue_date: issueDate,
      due_date: dateField.column === "due_date" ? dateField.defaultFrom(issueDate) : null,
      paid_date: dateField.column === "paid_date" ? dateField.defaultFrom(issueDate) : null,
      // 領収書は現金で受け取ることが多い（教室の単発サポートなど）。フォームで変えられる
      payment_method: doc_type === "receipt" ? "cash" : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    return { formError: "作成に失敗しました。時間をおいて再度お試しください。" };
  }

  revalidateDocuments();
  redirect(`/documents/${data.id}`);
}

// ---- 下書きの保存 ----

export type SaveDocumentState = {
  fieldErrors?: Record<string, string>;
  formError?: string;
  savedAt?: number;
};

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日付を選んでください");
const optionalDate = z.union([z.literal(""), dateString]);

const headerSchema = z
  .object({
    recipient_source: z.enum(["client", "student", "direct"]),
    client_id: z.string(),
    student_id: z.string(),
    recipient_name: optionalText,
    recipient_honorific: z.union([z.literal(""), z.enum(HONORIFICS)]),
    recipient_address: optionalText,
    subject: optionalText,
    issue_date: dateString,
    // 種別ごとの日付（有効期限・お支払期限・受領日）。どの列に入れるかは DB の doc_type で決める
    doc_date: optionalDate,
    payment_method: z.union([z.literal(""), z.enum(PAYMENT_METHODS)]),
    receipt_note: optionalText,
    note: optionalText,
  })
  .superRefine((d, ctx) => {
    if (d.recipient_source === "client" && !d.client_id) {
      ctx.addIssue({ code: "custom", path: ["client_id"], message: "取引先を選んでください" });
    }
    if (d.recipient_source === "student" && !d.student_id) {
      ctx.addIssue({ code: "custom", path: ["student_id"], message: "生徒を選んでください" });
    }
  });

const HEADER_FIELDS = [
  "recipient_source",
  "client_id",
  "student_id",
  "recipient_name",
  "recipient_honorific",
  "recipient_address",
  "subject",
  "issue_date",
  "doc_date",
  "payment_method",
  "receipt_note",
  "note",
] as const;

// 明細は行ごとの入力欄に name を付けず、クライアントが JSON にまとめて `items` で送る
// （行の増減・並べ替えがあるため。FormData の同名フィールドの順序に頼らない）。
const itemSchema = z.object({
  description: z.string().trim().min(1, "品目を入力してください"),
  quantity: z.coerce
    .number({ error: "数量を数字で入力してください" })
    .positive("数量は 0 より大きい数にしてください")
    .max(MAX_QUANTITY, `数量は ${MAX_QUANTITY} までです`)
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "数量は小数2桁までです"),
  unit: z.string().trim().max(10, "単位は10文字までです"),
  unit_price: z.coerce
    .number({ error: "単価を数字で入力してください" })
    .int("単価は1円単位の整数で入力してください")
    .min(-MAX_UNIT_PRICE, "単価が大きすぎます")
    .max(MAX_UNIT_PRICE, "単価が大きすぎます"),
});
const itemsSchema = z
  .array(itemSchema)
  .max(MAX_ITEMS, `明細は ${MAX_ITEMS} 行までです`);

function parseItems(raw: FormDataEntryValue | null) {
  let json: unknown;
  try {
    json = JSON.parse(String(raw ?? "[]"));
  } catch {
    return { error: "明細を読み取れませんでした。画面を開き直してください。" } as const;
  }
  const parsed = itemsSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const row = typeof issue?.path[0] === "number" ? `${issue.path[0] + 1}行目: ` : "";
    return { error: `明細 ${row}${issue?.message ?? "入力を確認してください"}` } as const;
  }
  // 金額はクライアントの表示値を信じず、ここで再計算した値を正とする
  const items = parsed.data.map((item) => ({
    ...item,
    amount: lineAmount({ quantity: item.quantity, unitPrice: item.unit_price }),
  }));
  const total = documentTotal(
    items.map((i) => ({ quantity: i.quantity, unitPrice: i.unit_price })),
  );
  const tooLarge = items.findIndex((i) => Math.abs(i.amount) > MAX_AMOUNT);
  if (tooLarge >= 0) {
    return { error: `明細 ${tooLarge + 1}行目: 金額が大きすぎます` } as const;
  }
  if (Math.abs(total) > MAX_AMOUNT) {
    return { error: "合計金額が大きすぎます" } as const;
  }
  return { items } as const;
}

export async function saveDocumentDraft(
  _prevState: SaveDocumentState,
  formData: FormData,
): Promise<SaveDocumentState> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { formError: "対象の書類が特定できませんでした。" };

  const header = headerSchema.safeParse(
    Object.fromEntries(
      HEADER_FIELDS.map((key) => [key, String(formData.get(key) ?? "")]),
    ),
  );
  const items = parseItems(formData.get("items"));
  if (!header.success || "error" in items) {
    return {
      fieldErrors: {
        ...(header.success ? {} : toFieldErrors(header.error)),
        ...("error" in items ? { items: items.error } : {}),
      },
    };
  }

  const supabase = await createClient();

  // 日付をどの列に入れるかは書類の種別で決まる。種別はフォームからではなく DB から読む。
  const { data: doc } = await supabase
    .from("documents")
    .select("doc_type, status")
    .eq("id", id)
    .maybeSingle();
  if (!doc || !isDocType(doc.doc_type)) {
    return { formError: "対象の書類が見つかりませんでした。" };
  }
  if (doc.status !== "draft") {
    return { formError: "発行済みの書類は編集できません。画面を開き直してください。" };
  }

  const d = header.data;
  const dateColumn = DOC_DATE_FIELDS[doc.doc_type].column;
  const docDate = nullIfEmpty(d.doc_date);

  const { error } = await supabase.rpc("save_document_draft", {
    p_id: id,
    p_doc: {
      issue_date: d.issue_date,
      due_date: dateColumn === "due_date" ? docDate : null,
      paid_date: dateColumn === "paid_date" ? docDate : null,
      // 支払方法・但し書きは領収書の項目。ほかの種別では保存しない
      payment_method: doc.doc_type === "receipt" ? nullIfEmpty(d.payment_method) : null,
      receipt_note: doc.doc_type === "receipt" ? nullIfEmpty(d.receipt_note) : null,
      client_id: d.recipient_source === "client" ? d.client_id : null,
      student_id: d.recipient_source === "student" ? d.student_id : null,
      recipient_name: d.recipient_name,
      recipient_honorific: nullIfEmpty(d.recipient_honorific),
      recipient_address: nullIfEmpty(d.recipient_address),
      subject: nullIfEmpty(d.subject),
      note: nullIfEmpty(d.note),
    },
    p_items: items.items.map((i) => ({
      description: i.description,
      quantity: i.quantity,
      unit: i.unit,
      unit_price: i.unit_price,
      amount: i.amount,
    })),
  });
  if (error) {
    // P0001 = 下書きではない（別タブで発行した直後など）
    if (error.code === "P0001") {
      return { formError: "発行済みの書類は編集できません。画面を開き直してください。" };
    }
    return { formError: GENERIC_ERROR };
  }

  revalidateDocuments();
  return { savedAt: Date.now() };
}

// ---- 下書きの削除 ----
// 発行済み・取消は控えとして残す（REQUIREMENTS_phase3 §4）ので、status = draft の行だけを消す。
// 明細は FK の ON DELETE CASCADE で一緒に消える。

export async function deleteDocumentDraft(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("documents").delete().eq("id", id).eq("status", "draft");

  revalidateDocuments();
  redirect("/documents");
}
