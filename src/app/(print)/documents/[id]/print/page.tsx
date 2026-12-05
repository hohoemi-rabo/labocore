import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { BRANDS, isBrandId } from "@/lib/documents/brands";
import {
  DOC_TYPE_LABELS,
  REVENUE_STAMP_THRESHOLD,
  isDocStatus,
  isDocType,
} from "@/lib/documents/doc-types";
import { ISSUER_COLUMNS, toIssuer, type Issuer } from "@/lib/documents/issuer";
import { currentTaxMode, type TaxMode } from "@/lib/documents/tax";
import { DocumentPaper } from "./document-paper";
import { PrintToolbar } from "./print-toolbar";

// 書類の A4 印刷ページ（チケット36・REQUIREMENTS_phase3 §6）。
// ブラウザの印刷／「PDFとして保存」でそのまま渡せる紙面を出す。紙面そのものは document-paper.tsx。

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// generateMetadata とページ本体で同じ書類を2回取りに行かない
const loadDocument = cache(async (id: string) => {
  const supabase = await createClient();
  const [{ data: doc }, { data: items }] = await Promise.all([
    supabase.from("documents").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("document_items")
      .select("description, quantity, unit, unit_price, amount")
      .eq("document_id", id)
      .order("sort_order"),
  ]);
  return { supabase, doc, items: items ?? [] };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_RE.test(id)) return {};
  const { doc } = await loadDocument(id);
  if (!doc || !isDocType(doc.doc_type)) return {};
  // タイトルが「PDFとして保存」の既定のファイル名になる（例: 見積書_Q2026-001_株式会社◯◯御中）
  const parts = [
    DOC_TYPE_LABELS[doc.doc_type],
    doc.doc_number ?? "下書き",
    doc.recipient_name ? `${doc.recipient_name}${doc.recipient_honorific ?? ""}` : null,
  ].filter(Boolean);
  return { title: parts.join("_") };
}

export default async function DocumentPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const { supabase, doc, items } = await loadDocument(id);
  if (!doc || !isDocType(doc.doc_type) || !isBrandId(doc.brand)) notFound();

  const status = isDocStatus(doc.status) ? doc.status : "draft";

  // 発行済み・取消は発行時に固定した発行者情報と税モードを使う（あとで事業者情報を変えても紙面は変わらない）。
  // 下書きだけ、いまの事業者情報から求める
  let issuer: Issuer;
  let taxMode: TaxMode;
  if (status === "draft") {
    const { data: settings } = await supabase
      .from("business_settings")
      .select(ISSUER_COLUMNS)
      .eq("id", 1)
      .maybeSingle();
    issuer = toIssuer(settings);
    taxMode = currentTaxMode(issuer.invoice_registration_number);
  } else {
    issuer = toIssuer(doc.issuer_snapshot);
    taxMode = doc.tax_mode === "qualified" ? "qualified" : "exempt";
  }

  return (
    <div className="doc-paper-page min-h-screen px-3 py-4 sm:px-6 sm:py-8 print:min-h-0 print:p-0">
      <PrintToolbar backHref={`/documents/${doc.id}`} />

      {/* 画面だけの注意（印刷はされない） */}
      {status === "draft" && (
        <p className="mx-auto mb-4 w-full max-w-[210mm] rounded-12 border border-doc-sub px-4 py-3 text-[15px] leading-jp print:hidden">
          下書きです。保存済みの内容で表示しています（番号は発行したときに付きます）。
        </p>
      )}
      {doc.doc_type === "receipt" &&
        status === "issued" &&
        doc.total_amount >= REVENUE_STAMP_THRESHOLD && (
          <p className="mx-auto mb-4 w-full max-w-[210mm] rounded-12 border border-doc-gold px-4 py-3 text-[15px] leading-jp print:hidden">
            5万円以上の領収書を紙で渡すときは収入印紙が必要です（PDF をメールや LINE で渡すなら不要）。
          </p>
        )}

      <DocumentPaper
        brand={BRANDS[doc.brand]}
        issuer={issuer}
        taxMode={taxMode}
        doc={{
          docType: doc.doc_type,
          status,
          docNumber: doc.doc_number,
          issueDate: doc.issue_date,
          dueDate: doc.due_date,
          paidDate: doc.paid_date,
          recipientName: doc.recipient_name,
          recipientHonorific: doc.recipient_honorific,
          recipientAddress: doc.recipient_address,
          subject: doc.subject,
          paymentMethod: doc.payment_method,
          receiptNote: doc.receipt_note,
          note: doc.note,
          totalAmount: doc.total_amount,
        }}
        items={items.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unit_price,
          amount: item.amount,
        }))}
      />
    </div>
  );
}
