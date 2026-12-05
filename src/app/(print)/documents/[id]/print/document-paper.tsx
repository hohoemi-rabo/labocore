import { formatDateJa, formatYen } from "@/lib/format";
import type { Brand } from "@/lib/documents/brands";
import {
  DOC_DATE_FIELDS,
  DOC_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  defaultReceiptNote,
  type DocStatus,
  type DocType,
} from "@/lib/documents/doc-types";
import type { Issuer } from "@/lib/documents/issuer";
import { taxBreakdown, type TaxMode } from "@/lib/documents/tax";
import { AddZeroLogo } from "./addzero-logo";

// 書類の A4 紙面（チケット36・REQUIREMENTS_phase3 §3・§6）。データ取得を持たない表示だけの部品。
//
// 紙面の約束:
// - 情報は白地の上の文字と罫線（border）だけで表す。背景色は「背景のグラフィック」オフで刷られない
// - 文字サイズは紙の書類の慣習に合わせる（本文 13〜14px ≒ 10pt）。管理画面の「本文17px」は画面の規則で、
//   A4 に明細15行を収める紙面には当てない
// - 明細表は thead を各ページで繰り返し、行の途中で改ページしない
// - 書類名も Noto Sans JP（明朝は足さない。フォントの追加読み込みを避け、名刺の文字組みにも合わせる）

/** 種別ごとの紙面の文言 */
const PAPER_TEXT: Record<DocType, { totalLabel: string; lead: string }> = {
  quote: { totalLabel: "お見積金額", lead: "下記のとおりお見積り申し上げます。" },
  invoice: { totalLabel: "ご請求金額", lead: "下記のとおりご請求申し上げます。" },
  receipt: { totalLabel: "領収金額", lead: "上記正に領収いたしました。" },
};

export type PaperDocument = {
  docType: DocType;
  status: DocStatus;
  docNumber: string | null;
  issueDate: string;
  dueDate: string | null;
  paidDate: string | null;
  recipientName: string;
  recipientHonorific: string | null;
  recipientAddress: string | null;
  subject: string | null;
  paymentMethod: string | null;
  receiptNote: string | null;
  note: string | null;
  totalAmount: number;
};

export type PaperItem = {
  description: string;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  amount: number;
};

function formatQuantity(quantity: number) {
  return quantity.toLocaleString("ja-JP", { maximumFractionDigits: 2 });
}

export function DocumentPaper({
  doc,
  items,
  brand,
  issuer,
  taxMode,
}: {
  doc: PaperDocument;
  items: readonly PaperItem[];
  brand: Brand;
  issuer: Issuer;
  /** 発行済み・取消は発行時に固定した値、下書きはいまの事業者情報から求めた値 */
  taxMode: TaxMode;
}) {
  const { docType, status } = doc;
  const breakdown = taxBreakdown(doc.totalAmount, taxMode);
  const text = PAPER_TEXT[docType];
  const dateField = DOC_DATE_FIELDS[docType];
  const docDate = dateField.column === "due_date" ? doc.dueDate : doc.paidDate;
  const receiptNote =
    docType === "receipt" ? (doc.receiptNote ?? defaultReceiptNote(doc.subject)) : null;
  const paymentMethod =
    doc.paymentMethod === "cash" || doc.paymentMethod === "bank_transfer"
      ? PAYMENT_METHOD_LABELS[doc.paymentMethod]
      : null;
  const bankLine = [issuer.bank_name, issuer.bank_branch].filter(Boolean).join(" ");
  const accountLine = [issuer.bank_account_type, issuer.bank_account_number].filter(Boolean).join(" ");
  const watermark = status === "draft" ? "下書き" : status === "void" ? "取消" : null;

  const labelClass = "text-[12px] text-doc-sub";

  return (
    <article
      className={`doc-paper relative mx-auto w-full max-w-[210mm] text-[14px] leading-[1.6] text-doc-ink shadow-elev-1 print:max-w-none print:shadow-none ${brand.theme.paperClass}`}
    >
      {/* 透かし。文字色（背景ではない）なので「背景のグラフィック」オフでも刷られる。
          印刷では position: fixed の要素が各ページに繰り返される */}
      {watermark && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-10 flex select-none items-center justify-center"
        >
          <span className="-rotate-[30deg] whitespace-nowrap text-[96px] font-black tracking-[.3em] text-doc-ink/[.09] sm:text-[140px]">
            {watermark}
          </span>
        </div>
      )}

      <div className="px-5 pb-8 pt-0 sm:px-[15mm] sm:pb-[15mm] print:p-0">
        {/* ブランドの帯（border で描く） */}
        <div className={brand.theme.bandClass} aria-hidden />
        <div className={`mt-[3px] ${brand.theme.bandLineClass}`} aria-hidden />

        {/* 書類名・番号・発行日 */}
        <header className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="text-[30px] font-black leading-none tracking-[.4em] text-doc-green">
            {DOC_TYPE_LABELS[docType]}
          </h1>
          <dl className="grid grid-cols-[auto_auto] gap-x-3 text-[13px] tabular-nums">
            <dt className="text-doc-sub">No.</dt>
            <dd>{doc.docNumber ?? "（発行時に採番）"}</dd>
            <dt className="text-doc-sub">発行日</dt>
            <dd>{formatDateJa(doc.issueDate)}</dd>
          </dl>
        </header>

        {/* 宛名（左）と発行者（右） */}
        <section className="mt-8 grid gap-8 sm:grid-cols-[1.2fr_1fr] print:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-4">
            <div>
              <p className="border-b border-doc-ink pb-1 text-[20px] font-bold leading-snug">
                {doc.recipientName || "（宛名未入力）"}
                <span className="ml-3 text-[16px]">{doc.recipientHonorific}</span>
              </p>
              {doc.recipientAddress && (
                <p className="mt-1 text-[13px]">{doc.recipientAddress}</p>
              )}
            </div>

            {doc.subject && (
              <p>
                <span className={`${labelClass} mr-3`}>件名</span>
                {doc.subject}
              </p>
            )}

            {docType !== "receipt" && <p className="text-[13px]">{text.lead}</p>}

            {/* 合計金額の大きな表示 */}
            <div className={`border-b-2 pb-1 ${brand.theme.accentRuleClass}`}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[14px] font-bold">{text.totalLabel}</span>
                <span className="text-[26px] font-black tabular-nums">
                  {formatYen(doc.totalAmount)}
                  {breakdown.mode === "qualified" && (
                    <span className="ml-1 text-[13px] font-bold">（税込）</span>
                  )}
                </span>
              </div>
            </div>

            {docType === "receipt" && (
              <div className="flex flex-col gap-1">
                {receiptNote && <p>但し {receiptNote}</p>}
                <p className="text-[13px]">{text.lead}</p>
              </div>
            )}

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px] tabular-nums">
              {docDate && (
                <>
                  <dt className="text-doc-sub">{dateField.label}</dt>
                  <dd>{formatDateJa(docDate)}</dd>
                </>
              )}
              {docType === "receipt" && paymentMethod && (
                <>
                  <dt className="text-doc-sub">お支払方法</dt>
                  <dd>{paymentMethod}</dd>
                </>
              )}
            </dl>
          </div>

          {/* 発行者欄（ブランド表記は文字組み・ロゴ画像は無い） */}
          <address className="flex flex-col gap-1 not-italic sm:items-end sm:text-right print:items-end print:text-right">
            {brand.id === "addzero" ? (
              // 名刺と同じく副題を上に、ロゴを下に組む。副題は名刺では淡い金（#d7ce9a）だが、
              // 深緑の地向けの明るさで白い紙では消えてしまうため、金を暗くした doc-gold-deep にする（先生と決定。
              // 線やロゴの「o」は doc-gold のまま。小さな文字だけ暗くして読みやすくしている）
              <>
                {brand.subtitle && <p className="text-[12px] font-bold text-doc-gold-deep">{brand.subtitle}</p>}
                <AddZeroLogo className="h-[26px] w-auto text-doc-green" />
              </>
            ) : (
              <>
                <p className="text-[20px] font-black leading-tight text-doc-green">{brand.name}</p>
                {brand.subtitle && <p className="text-[12px] text-doc-sub">{brand.subtitle}</p>}
              </>
            )}
            <div className="mt-2 flex flex-col gap-0.5 text-[13px] tabular-nums">
              {issuer.owner_name && <p className="font-bold">{issuer.owner_name}</p>}
              {(issuer.postal_code || issuer.address) && (
                <p>
                  {issuer.postal_code && <>〒{issuer.postal_code} </>}
                  {issuer.address}
                </p>
              )}
              {issuer.phone && <p>TEL {issuer.phone}</p>}
              {issuer.email && <p>{issuer.email}</p>}
              {breakdown.mode === "qualified" && issuer.invoice_registration_number && (
                <p>登録番号 {issuer.invoice_registration_number}</p>
              )}
            </div>
          </address>
        </section>

        {/* 明細 */}
        {/* 375px の画面では品目欄が1文字ずつ折れるので、画面だけ横スクロールにする（印刷は A4 幅に収まる） */}
        <div className="mt-8 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[34rem] border-collapse text-[13px] tabular-nums print:min-w-0">
            {/* thead は印刷で各ページの頭に繰り返される（table-header-group） */}
            <thead className="table-header-group">
              <tr className="border-b-2 border-doc-green text-doc-green">
                <th className="py-1.5 pr-2 text-left font-bold">品目</th>
                <th className="w-[4.5em] px-2 py-1.5 text-right font-bold">数量</th>
                <th className="w-[4em] px-2 py-1.5 text-left font-bold">単位</th>
                <th className="w-[7em] px-2 py-1.5 text-right font-bold">単価</th>
                <th className="w-[8em] py-1.5 pl-2 text-right font-bold">金額</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={i} className="break-inside-avoid border-b border-doc-rule">
                  <td className="break-words py-1.5 pr-2 align-top">{item.description}</td>
                  <td className="px-2 py-1.5 text-right align-top">{formatQuantity(item.quantity)}</td>
                  <td className="px-2 py-1.5 align-top">{item.unit}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right align-top">
                    {formatYen(item.unitPrice)}
                  </td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right align-top">
                    {formatYen(item.amount)}
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr className="border-b border-doc-rule">
                  <td colSpan={5} className="py-3 text-center text-doc-sub">
                    明細がありません
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 小計・合計（免税は合計のみ。適格は 10%対象の内訳を添える） */}
        <div className="mt-3 flex break-inside-avoid justify-end">
          <dl className="flex min-w-[16em] flex-col gap-1 text-[13px] tabular-nums">
            {breakdown.mode === "qualified" && (
              <>
                <div className="flex justify-between gap-6">
                  <dt>10%対象</dt>
                  <dd>{formatYen(breakdown.taxableTotal)}</dd>
                </div>
                <div className="flex justify-between gap-6 text-doc-sub">
                  <dt className="pl-3">うち消費税</dt>
                  <dd>{formatYen(breakdown.tax)}</dd>
                </div>
              </>
            )}
            {/* 罫線は行全体に1本で引く（dt/dd に別々に付けると間が途切れる） */}
            <div className={`flex items-baseline justify-between gap-6 border-t-2 pt-1 ${brand.theme.accentRuleClass}`}>
              <dt className="font-bold">合計</dt>
              <dd className="text-[16px] font-black">{formatYen(doc.totalAmount)}</dd>
            </div>
          </dl>
        </div>

        {/* 振込先（請求書） */}
        {docType === "invoice" && (bankLine || accountLine || issuer.bank_account_holder) && (
          <section className="mt-8 break-inside-avoid border border-doc-green px-4 py-3">
            <h2 className="mb-1 text-[13px] font-bold text-doc-green">お振込先</h2>
            <div className="flex flex-col gap-0.5 text-[13px] tabular-nums">
              {bankLine && <p>{bankLine}</p>}
              {accountLine && <p>{accountLine}</p>}
              {issuer.bank_account_holder && <p>口座名義 {issuer.bank_account_holder}</p>}
            </div>
          </section>
        )}

        {/* 備考 */}
        {doc.note && (
          <section className="mt-6 break-inside-avoid">
            <h2 className="mb-1 border-b border-doc-rule pb-0.5 text-[13px] font-bold text-doc-green">
              備考
            </h2>
            <p className="whitespace-pre-wrap break-words text-[13px]">{doc.note}</p>
          </section>
        )}
      </div>
    </article>
  );
}
