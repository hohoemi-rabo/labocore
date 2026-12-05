import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateJa, jstDateOf } from "@/lib/format";
import { BRANDS, isBrandId } from "@/lib/documents/brands";
import {
  DOC_DATE_FIELDS,
  DOC_STATUS_LABELS,
  DOC_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  REVENUE_STAMP_THRESHOLD,
  defaultReceiptNote,
  docRefLabel,
  isDocStatus,
  isDocType,
} from "@/lib/documents/doc-types";
import { currentTaxMode, taxBreakdown, type TaxMode } from "@/lib/documents/tax";
import { Yen } from "@/components/yen";
import { ConfirmDialog } from "@/components/v2/confirm-dialog";
import {
  cardClass,
  outlineButtonClass,
  sectionTitleClass,
  tricolorSmClass,
  v2CanvasClass,
} from "@/components/v2/styles";
import { deleteDocumentDraft, voidDocument } from "../actions";
import { DeriveButtons } from "./derive-buttons";
import { DocumentForm, type RecipientOption } from "./document-form";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 取引先の住所を書類の宛先住所1行にする（郵便番号があれば先頭に〒） */
function joinAddress(postalCode: string | null, address: string | null) {
  const parts = [postalCode ? `〒${postalCode}` : null, address].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : null;
}

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // uuid 以外を DB に投げると 22P02 になるので、先に 404 にする
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: doc }, { data: items }] = await Promise.all([
    // 変換元（source）と、この書類から作った書類（derived）も一緒に取る（自己参照の FK）
    supabase
      .from("documents")
      .select(
        "*, source:source_document_id(id, doc_type, doc_number), derived:documents!source_document_id(id, doc_type, doc_number, status, created_at)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("document_items")
      .select("description, quantity, unit, unit_price, amount")
      .eq("document_id", id)
      .order("sort_order"),
  ]);

  if (!doc || !isDocType(doc.doc_type) || !isBrandId(doc.brand)) notFound();

  const docType = doc.doc_type;
  const brand = BRANDS[doc.brand];
  const status = isDocStatus(doc.status) ? doc.status : "draft";
  const dateField = DOC_DATE_FIELDS[docType];
  const docDate = doc[dateField.column];
  const derived = [...(doc.derived ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));

  const header = (
    <div className="mb-6 flex flex-col gap-4">
      <Link href="/documents" className="inline-flex min-h-[44px] items-center self-start text-[15px] text-sub">
        ‹ 書類
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[23px] font-black tracking-[.02em]">
          {DOC_TYPE_LABELS[docType]}
        </h1>
        <div className={`${tricolorSmClass} flex-none`} aria-hidden />
      </div>
      <p className="flex flex-wrap items-center gap-2 text-[15px] text-fg-body">
        <span className="font-bold text-fg">{brand.name}</span>
        <span className="text-sub">・</span>
        {status === "draft" ? (
          <span className="rounded-pill border border-dashed border-line px-3 py-0.5 text-[14px] font-bold text-sub">
            下書き
          </span>
        ) : (
          <span className="tabular-nums">
            {doc.doc_number}（{DOC_STATUS_LABELS[status]}）
          </span>
        )}
      </p>
      {/* 印刷ページは保存済みの内容で組む（下書きの未保存の変更は載らない） */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/documents/${doc.id}/print`}
          prefetch={false}
          className={`${outlineButtonClass} self-start`}
        >
          印刷・PDF
        </Link>
        {status === "draft" && (
          <span className="text-[15px] text-sub">保存済みの内容で印刷します</span>
        )}
      </div>
      {(doc.source || derived.length > 0) && (
        <ul className="flex flex-col text-[15px] text-fg-body">
          {doc.source && (
            <li>
              <Link
                href={`/documents/${doc.source.id}`}
                className="inline-flex min-h-[44px] items-center gap-1 font-bold text-accent"
              >
                {docRefLabel(doc.source)}
              </Link>
              {doc.source.doc_type === docType ? " の複製" : " から作成"}
            </li>
          )}
          {derived.map((d) => (
            <li key={d.id}>
              <Link
                href={`/documents/${d.id}`}
                className="inline-flex min-h-[44px] items-center gap-1 font-bold text-accent"
              >
                → {docRefLabel(d)}
              </Link>
              {d.status === "void" ? "（取消）" : ""} を作成済み
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  // 発行済み・取消は閲覧だけ。直したいときは取消して複製から出し直す（REQUIREMENTS_phase3 §4）
  if (status !== "draft") {
    // 税モードは発行時に固定した値を使う（いまの事業者情報からは求めない）
    const taxMode: TaxMode = doc.tax_mode === "qualified" ? "qualified" : "exempt";
    const breakdown = taxBreakdown(doc.total_amount, taxMode);
    const receiptNote =
      docType === "receipt" ? (doc.receipt_note ?? defaultReceiptNote(doc.subject)) : null;
    const paymentMethod =
      doc.payment_method === "cash" || doc.payment_method === "bank_transfer"
        ? PAYMENT_METHOD_LABELS[doc.payment_method]
        : null;

    return (
      <div className={v2CanvasClass}>
        <div className="mx-auto max-w-[680px]">
          {header}

          {status === "void" && (
            <p className="mb-6 rounded-12 border border-off-line bg-off-surface px-4 py-3 text-[17px] leading-jp text-off">
              この書類は取消済みです
              {doc.voided_at && `（${formatDateJa(jstDateOf(doc.voided_at))}）`}。
              出し直すときは「複製」から新しい下書きを作ってください。
            </p>
          )}

          <div className={`${cardClass} flex flex-col gap-3 px-5 py-5`}>
            <div>
              <p className="text-[19px] font-black">
                {doc.recipient_name} {doc.recipient_honorific}
              </p>
              {doc.recipient_address && (
                <p className="text-[15px] text-fg-body">{doc.recipient_address}</p>
              )}
            </div>
            {doc.subject && <p className="text-fg-body">件名: {doc.subject}</p>}
            <p className="text-[15px] tabular-nums text-sub">
              発行日 {formatDateJa(doc.issue_date)}
              {docDate && `・${dateField.label} ${formatDateJa(docDate)}`}
            </p>
            {(receiptNote || paymentMethod) && (
              <p className="text-[15px] text-fg-body">
                {receiptNote && <>但し {receiptNote}</>}
                {receiptNote && paymentMethod && "・"}
                {paymentMethod && <>お支払方法 {paymentMethod}</>}
              </p>
            )}
            <ul className="flex flex-col gap-1 border-t border-line pt-3">
              {(items ?? []).map((item, i) => (
                <li key={i} className="flex justify-between gap-3 text-[17px]">
                  <span className="min-w-0 break-words">
                    {item.description}
                    <span className="ml-2 text-[14px] tabular-nums text-sub">
                      {item.quantity}
                      {item.unit} × <Yen amount={item.unit_price} />
                    </span>
                  </span>
                  <span className="flex-none tabular-nums">
                    <Yen amount={item.amount} />
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col items-end gap-1 border-t border-line pt-3">
              <p className="text-[23px] font-black tabular-nums">
                <Yen amount={doc.total_amount} />
              </p>
              {breakdown.mode === "qualified" && (
                <p className="text-[14px] tabular-nums text-sub">
                  10%対象 <Yen amount={breakdown.taxableTotal} />（うち消費税 <Yen amount={breakdown.tax} />）
                </p>
              )}
            </div>
            {doc.note && (
              <p className="whitespace-pre-wrap break-words border-t border-line pt-3 text-[15px] text-fg-body">
                {doc.note}
              </p>
            )}
          </div>

          {docType === "receipt" && status === "issued" && doc.total_amount >= REVENUE_STAMP_THRESHOLD && (
            <p className="mt-4 rounded-12 border border-news-line px-4 py-3 text-[15px] leading-jp text-news">
              5万円以上の領収書を紙で渡すときは収入印紙が必要です（PDF をメールや LINE で渡すなら不要）。
            </p>
          )}

          <section className="mt-8 flex flex-col gap-3">
            <h2 className={sectionTitleClass}>この書類から作る</h2>
            <DeriveButtons
              key={doc.id}
              documentId={doc.id}
              docType={docType}
              canConvert={status === "issued"}
            />
          </section>

          {status === "issued" && (
            <div className="mt-10 flex flex-wrap gap-3 border-t border-line pt-6">
              <ConfirmDialog
                triggerLabel="この書類を取消"
                title={`${doc.doc_number} を取消しますか？`}
                message="取消した書類は一覧に残り、再発行はできません。出し直すときは複製から新しい下書きを作ります。"
                confirmLabel="取消する"
                action={voidDocument}
                hidden={{ id: doc.id }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  // 削除済み（is_active=false）の取引先・生徒が選ばれている下書きでも、選択肢から消えないように補う
  const [{ data: clients }, { data: students }, { data: settings }] = await Promise.all([
    supabase
      .from("clients")
      .select("id, name, honorific, postal_code, address")
      .or(doc.client_id ? `is_active.eq.true,id.eq.${doc.client_id}` : "is_active.eq.true")
      .order("name"),
    supabase
      .from("students")
      .select("id, name, kana, address")
      .or(doc.student_id ? `is_active.eq.true,id.eq.${doc.student_id}` : "is_active.eq.true")
      .order("kana"),
    supabase
      .from("business_settings")
      .select("invoice_registration_number")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const clientOptions: RecipientOption[] = (clients ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    honorific: c.honorific,
    address: joinAddress(c.postal_code, c.address),
  }));
  // 生徒さんあては個人なので敬称は「様」（REQUIREMENTS_phase3 §5）
  const studentOptions: RecipientOption[] = (students ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    honorific: "様",
    address: s.address,
  }));

  return (
    <div className={v2CanvasClass}>
      <div className="mx-auto max-w-[680px]">
        {header}

        {/* ⚠️ key に書類 ID を入れる。/documents/A → /documents/B の移動（35 の変換・複製）では
            App Router がクライアントコンポーネントを再マウントしないため、無いと前の書類の
            宛名や明細が残ったまま表示される（23 で判明した落とし穴） */}
        <DocumentForm
          key={doc.id}
          clients={clientOptions}
          students={studentOptions}
          taxMode={currentTaxMode(settings?.invoice_registration_number)}
          values={{
            id: doc.id,
            docType,
            clientId: doc.client_id,
            studentId: doc.student_id,
            recipientName: doc.recipient_name,
            recipientHonorific: doc.recipient_honorific,
            recipientAddress: doc.recipient_address,
            subject: doc.subject,
            issueDate: doc.issue_date,
            docDate,
            paymentMethod: doc.payment_method,
            receiptNote: doc.receipt_note,
            note: doc.note,
            items: (items ?? []).map((i) => ({
              description: i.description,
              quantity: i.quantity,
              unit: i.unit,
              unitPrice: i.unit_price,
            })),
          }}
        />

        {/* 確認ダイアログは自前の <form> を持つので、DocumentForm の <form> の外に置く */}
        <div className="mt-10 flex flex-wrap gap-3 border-t border-line pt-6">
          <ConfirmDialog
            triggerLabel="この下書きを削除"
            title="下書きを削除しますか？"
            message="この下書きと明細を削除します。元に戻せません。"
            confirmLabel="削除する"
            action={deleteDocumentDraft}
            hidden={{ id: doc.id }}
          />
        </div>
      </div>
    </div>
  );
}
