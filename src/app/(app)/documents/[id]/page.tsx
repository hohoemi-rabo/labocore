import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateJa } from "@/lib/format";
import { BRANDS, isBrandId } from "@/lib/documents/brands";
import {
  DOC_DATE_FIELDS,
  DOC_STATUS_LABELS,
  DOC_TYPE_LABELS,
  isDocStatus,
  isDocType,
} from "@/lib/documents/doc-types";
import { currentTaxMode } from "@/lib/documents/tax";
import { Yen } from "@/components/yen";
import { ConfirmDialog } from "@/components/v2/confirm-dialog";
import { cardClass, tricolorSmClass, v2CanvasClass } from "@/components/v2/styles";
import { deleteDocumentDraft } from "../actions";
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
    supabase.from("documents").select("*").eq("id", id).maybeSingle(),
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
    </div>
  );

  // 発行済み・取消は編集できない。発行・取消・変換・複製・印刷の操作は 35・36 で足す
  if (status !== "draft") {
    return (
      <div className={v2CanvasClass}>
        <div className="mx-auto max-w-[680px]">
          {header}
          <div className={`${cardClass} flex flex-col gap-3 px-5 py-5`}>
            <p className="text-[19px] font-black">
              {doc.recipient_name} {doc.recipient_honorific}
            </p>
            {doc.subject && <p className="text-fg-body">{doc.subject}</p>}
            <p className="text-[15px] tabular-nums text-sub">
              発行日 {formatDateJa(doc.issue_date)}
              {docDate && `・${dateField.label} ${formatDateJa(docDate)}`}
            </p>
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
            <p className="border-t border-line pt-3 text-right text-[23px] font-black tabular-nums">
              <Yen amount={doc.total_amount} />
            </p>
          </div>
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
