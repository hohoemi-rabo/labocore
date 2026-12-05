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
  CONVERT_TARGETS,
  DOC_DATE_FIELDS,
  DOC_TYPES,
  DOC_TYPE_LABELS,
  PAYMENT_METHODS,
  draftDates,
  isDocType,
  type DocType,
  type PaymentMethod,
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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .insert({
      doc_type,
      brand,
      // 宛名は NOT NULL。下書きの段階では空で始め、発行前（35）に必須チェックする
      recipient_name: "",
      ...draftDates(doc_type, todayJst()),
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

// ---- 発行（採番・スナップショット） ----
// 番号・税モード・発行者情報のスナップショットは RPC `issue_document` が1トランザクションで確定する（31）。
// ここでは RPC では見ない「発行してよい中身か」を、先生に分かる文言で先に確かめる。

export type IssueDocumentState = { error?: string };

/** 請求書に印字する振込先。どれか1つでも欠けていたら請求書は発行させない */
const BANK_FIELDS = [
  "bank_name",
  "bank_branch",
  "bank_account_type",
  "bank_account_number",
  "bank_account_holder",
] as const;

export async function issueDocument(
  _prevState: IssueDocumentState,
  formData: FormData,
): Promise<IssueDocumentState> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "対象の書類が特定できませんでした。" };

  const supabase = await createClient();
  const [{ data: doc }, { count: itemCount, error: itemsError }, { data: settings }] =
    await Promise.all([
      supabase
        .from("documents")
        .select("doc_type, status, recipient_name")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("document_items")
        .select("id", { count: "exact", head: true })
        .eq("document_id", id),
      supabase
        .from("business_settings")
        .select("bank_name, bank_branch, bank_account_type, bank_account_number, bank_account_holder")
        .eq("id", 1)
        .maybeSingle(),
    ]);

  if (!doc || itemsError) return { error: "対象の書類が見つかりませんでした。" };
  if (doc.status !== "draft") {
    return { error: "この書類はすでに発行されています。画面を開き直してください。" };
  }
  // 下書きの保存では宛名・明細を必須にしていない（途中保存できるように・34）ので、ここで止める
  if (!doc.recipient_name.trim()) {
    return { error: "宛名が入っていません。宛名を入れて保存してから発行してください。" };
  }
  if (!itemCount) {
    return { error: "明細がありません。1行以上入れて保存してから発行してください。" };
  }
  if (doc.doc_type === "invoice" && !BANK_FIELDS.every((f) => settings?.[f])) {
    return {
      error:
        "振込先が設定されていないため、請求書を発行できません。設定の「事業者情報」で振込先を入れてください。",
    };
  }

  const { error } = await supabase.rpc("issue_document", { p_id: id });
  if (error) {
    // P0001 = draft 以外（別タブで発行済み）/ P0002 = 書類か事業者情報が無い（31 の実装メモ）
    if (error.code === "P0001") {
      return { error: "この書類はすでに発行されています。画面を開き直してください。" };
    }
    if (error.code === "P0002") {
      return { error: "書類または事業者情報が見つかりませんでした。設定の「事業者情報」を確認してください。" };
    }
    return { error: "発行に失敗しました。時間をおいて再度お試しください。" };
  }

  revalidateDocuments();
  redirect(`/documents/${id}`);
}

// ---- 取消 ----
// 発行済みだけを取消にする。番号はそのまま残し（欠番にしない）、一覧にも残す（REQUIREMENTS_phase3 §4）。

export async function voidDocument(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const now = new Date().toISOString();
  const supabase = await createClient();
  await supabase
    .from("documents")
    .update({ status: "void", voided_at: now, updated_at: now })
    .eq("id", id)
    .eq("status", "issued");

  revalidateDocuments();
  redirect(`/documents/${id}`);
}

// ---- 変換・複製 ----
// 発行済み（複製は取消も）の書類から新しい下書きを作る。元の書類は一切書き換えない。
// - 変換: 種別を変える（見積 → 請求・領収 / 請求 → 領収）。宛先・件名・明細・ブランドを引き継ぐ
// - 複製: 同じ種別。取消した書類を出し直す用途もあるので、備考・但し書きまで引き継ぐ
// どちらも `source_document_id` に元の書類を入れ、日付は今日を基準に振り直す。

export type DeriveDocumentState = { error?: string };

/** 変換先が領収書のときの支払方法の既定（請求書からなら振込、ほかは現金） */
function derivedPaymentMethod(
  from: DocType,
  to: DocType,
  sourceMethod: string | null,
): PaymentMethod | null {
  if (to !== "receipt") return null;
  if (from === "receipt") return (sourceMethod as PaymentMethod | null) ?? null;
  return from === "invoice" ? "bank_transfer" : "cash";
}

export async function deriveDocument(
  _prevState: DeriveDocumentState,
  formData: FormData,
): Promise<DeriveDocumentState> {
  const id = String(formData.get("id") ?? "");
  const to = formData.get("to");
  if (!id || !isDocType(to)) return { error: "操作を特定できませんでした。画面を開き直してください。" };

  const supabase = await createClient();
  const [{ data: source }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from("documents").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("document_items")
      .select("sort_order, description, quantity, unit, unit_price, amount")
      .eq("document_id", id)
      .order("sort_order"),
  ]);
  if (!source || !isDocType(source.doc_type) || itemsError) {
    return { error: "元の書類が見つかりませんでした。" };
  }

  const from = source.doc_type;
  const isDuplicate = from === to;
  if (isDuplicate ? source.status === "draft" : source.status !== "issued") {
    return { error: "この書類からは作成できません。画面を開き直してください。" };
  }
  if (!isDuplicate && !CONVERT_TARGETS[from].includes(to)) {
    return { error: `${DOC_TYPE_LABELS[from]}から${DOC_TYPE_LABELS[to]}は作れません。` };
  }

  const { data: created, error: insertError } = await supabase
    .from("documents")
    .insert({
      doc_type: to,
      brand: source.brand,
      ...draftDates(to, todayJst()),
      client_id: source.client_id,
      student_id: source.student_id,
      recipient_name: source.recipient_name,
      recipient_honorific: source.recipient_honorific,
      recipient_address: source.recipient_address,
      subject: source.subject,
      payment_method: derivedPaymentMethod(from, to, source.payment_method),
      // 但し書き・備考は書類の種類に結びついた文言なので、変換では引き継がない
      receipt_note: isDuplicate ? source.receipt_note : null,
      note: isDuplicate ? source.note : null,
      source_document_id: source.id,
    })
    .select("id")
    .single();
  if (insertError || !created) {
    return { error: "作成に失敗しました。時間をおいて再度お試しください。" };
  }

  if (items && items.length > 0) {
    const { error } = await supabase
      .from("document_items")
      .insert(items.map((i) => ({ ...i, document_id: created.id })));
    if (error) {
      // 明細の無い下書きを残さない（見出しだけの写しは紛らわしい）
      await supabase.from("documents").delete().eq("id", created.id).eq("status", "draft");
      return { error: "明細の写しに失敗しました。時間をおいて再度お試しください。" };
    }
  }

  revalidateDocuments();
  redirect(`/documents/${created.id}`);
}
