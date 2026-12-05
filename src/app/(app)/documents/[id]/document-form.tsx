"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import {
  labelClass,
  inputClass,
  selectClass,
  textareaClass,
  cellInputClass,
  errorClass,
  errorBandClass,
} from "@/components/v2/form";
import { sectionTitleClass, skyButtonClass } from "@/components/v2/styles";
import { Yen } from "@/components/yen";
import { HONORIFICS } from "@/lib/documents/honorifics";
import {
  DOC_DATE_FIELDS,
  DOC_TYPE_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  REVENUE_STAMP_THRESHOLD,
  defaultReceiptNote,
  type DocType,
} from "@/lib/documents/doc-types";
import { MAX_ITEMS, lineAmount } from "@/lib/documents/amount";
import { taxBreakdown, type TaxMode } from "@/lib/documents/tax";
import { saveDocumentDraft } from "../actions";
import { IssueButton } from "./issue-button";

// 書類（下書き）の編集フォーム。REQUIREMENTS_phase3 §3・§5。
//
// - 送信ボタン1つの「ログインフォーム型」（onSubmit で止めて手動 dispatch・action 属性なし）
// - 宛先（宛名・敬称・住所）と日付・件名は**制御コンポーネント**: 取引先／生徒を選んだときに
//   流し込み、発行日を変えたときに期限を追従させるため
// - 明細も制御コンポーネント（行の増減・並べ替えがあるため）。行の入力欄には name を付けず、
//   送信時に JSON にまとめて `items` で送る。行の key はクライアントで振る安定 id
// - 金額・合計は amount.ts の純関数で即時計算する。保存時はサーバーが再計算した値が正
// - 「発行する」は保存と別のボタン（35）。発行は DB に保存済みの内容で行うので、
//   未保存の変更があるあいだは押せないようにする（画面と発行内容の食い違いを作らない）

export type RecipientOption = {
  id: string;
  name: string;
  honorific: string;
  /** 書類に流し込む住所（郵便番号込みの1行） */
  address: string | null;
};

export type DocumentFormValues = {
  id: string;
  docType: DocType;
  clientId: string | null;
  studentId: string | null;
  recipientName: string;
  recipientHonorific: string | null;
  recipientAddress: string | null;
  subject: string | null;
  issueDate: string;
  /** 種別ごとの日付（見積=有効期限・請求=支払期限 → due_date / 領収=受領日 → paid_date） */
  docDate: string | null;
  paymentMethod: string | null;
  receiptNote: string | null;
  note: string | null;
  items: {
    description: string;
    quantity: number;
    unit: string | null;
    unitPrice: number;
  }[];
};

type Source = "client" | "student" | "direct";

type ItemDraft = {
  key: string;
  description: string;
  /** 入力途中（"1." や "-"）を保てるよう文字列で持つ */
  quantity: string;
  unit: string;
  unitPrice: string;
};

let keySeq = 0;
/** 行の key。並べ替え・削除しても入力欄が別の行に入れ替わらないよう、行に固定で振る */
const newKey = () => `item-${Date.now().toString(36)}-${(keySeq++).toString(36)}`;

const emptyItem = (): ItemDraft => ({
  key: newKey(),
  description: "",
  quantity: "1",
  unit: "",
  unitPrice: "",
});

/** 入力中の文字列を数として読む。読めなければ null（金額欄は「—」にする） */
function toNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function itemAmount(item: ItemDraft): number | null {
  const quantity = toNumber(item.quantity);
  const unitPrice = toNumber(item.unitPrice);
  if (quantity === null || unitPrice === null) return null;
  return lineAmount({ quantity, unitPrice: Math.trunc(unitPrice) });
}

// 文字色は base に含めず各ボタンが持つ（同じプロパティのユーティリティを2つ並べない）
const smallButtonBase =
  "flex h-11 w-11 flex-none items-center justify-center rounded-12 border border-line text-[17px] font-bold transition active:scale-95 disabled:opacity-30";
const moveButtonClass = `${smallButtonBase} text-fg`;
const removeButtonClass = `${smallButtonBase} text-off`;
const sourceTabBase =
  "flex min-h-[44px] flex-1 items-center justify-center rounded-12 px-3 text-[15px] font-bold transition active:scale-95";

export function DocumentForm({
  values,
  clients,
  students,
  taxMode,
}: {
  values: DocumentFormValues;
  clients: RecipientOption[];
  students: RecipientOption[];
  /** いま発行したらどちらの税表示になるか（下書きのプレビュー用） */
  taxMode: TaxMode;
}) {
  const [state, formAction, pending] = useActionState(saveDocumentDraft, {});
  const formRef = useRef<HTMLFormElement>(null);
  const e = state.fieldErrors;
  const dateField = DOC_DATE_FIELDS[values.docType];
  const isReceipt = values.docType === "receipt";

  // ---- 宛先 ----
  const [source, setSource] = useState<Source>(
    values.clientId ? "client" : values.studentId ? "student" : "direct",
  );
  const [clientId, setClientId] = useState(values.clientId ?? "");
  const [studentId, setStudentId] = useState(values.studentId ?? "");
  const [recipientName, setRecipientName] = useState(values.recipientName);
  const [honorific, setHonorific] = useState(values.recipientHonorific ?? "");
  const [address, setAddress] = useState(values.recipientAddress ?? "");

  /** 取引先・生徒を選んだら宛名・敬称・住所を流し込む（以後は自由に手直しできる） */
  function fillFrom(option: RecipientOption | undefined) {
    if (!option) return;
    setRecipientName(option.name);
    setHonorific(option.honorific);
    setAddress(option.address ?? "");
  }

  // ---- 日付・件名 ----
  const [issueDate, setIssueDate] = useState(values.issueDate);
  const [docDate, setDocDate] = useState(values.docDate ?? "");
  const [subject, setSubject] = useState(values.subject ?? "");

  /**
   * 発行日を変えたとき、期限が「前の発行日から出した既定値」のままなら新しい発行日に追従させる。
   * 先生が手で変えた期限は上書きしない。
   */
  function changeIssueDate(next: string) {
    if (next && (docDate === "" || docDate === dateField.defaultFrom(issueDate))) {
      setDocDate(dateField.defaultFrom(next));
    }
    setIssueDate(next);
  }

  // ---- 明細 ----
  const [items, setItems] = useState<ItemDraft[]>(() =>
    values.items.length > 0
      ? values.items.map((i) => ({
          key: newKey(),
          description: i.description,
          quantity: String(i.quantity),
          unit: i.unit ?? "",
          unitPrice: String(i.unitPrice),
        }))
      : [emptyItem()],
  );

  function updateItem(key: string, patch: Partial<Omit<ItemDraft, "key">>) {
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }
  function moveItem(index: number, delta: -1 | 1) {
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }
  function removeItem(key: string) {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }

  const amounts = items.map(itemAmount);
  const total = amounts.reduce<number>((sum, a) => sum + (a ?? 0), 0);
  const breakdown = taxBreakdown(total, taxMode);

  // ---- 未保存の変更 ----
  // 触るたびに editVersion を進め、送信時の版を覚えておく。保存が成功したら（savedAt が変わったら）
  // その版を「保存済み」とする。送信中にさらに触った分は未保存のまま残る。
  const [editVersion, setEditVersion] = useState(0);
  const [submittedVersion, setSubmittedVersion] = useState(0);
  const [savedVersion, setSavedVersion] = useState(0);
  const [seenSavedAt, setSeenSavedAt] = useState<number | undefined>();
  if (state.savedAt !== seenSavedAt) {
    // レンダー中の state 調整（React 公式の「props/結果の変化に合わせて state を直す」パターン）
    setSeenSavedAt(state.savedAt);
    if (state.savedAt !== undefined) setSavedVersion(submittedVersion);
  }
  const dirty = editVersion !== savedVersion;
  const markDirty = () => setEditVersion((v) => v + 1);
  // 保存後に入力し直したら「保存しました」を下げる（未保存の変更があるのに完了と出し続けない）
  const showSaved = state.savedAt !== undefined && !dirty;

  return (
    <>
      <form
        ref={formRef}
        onSubmit={(ev) => {
          ev.preventDefault();
          const form = formRef.current;
          if (!form) return;
          setSubmittedVersion(editVersion);
          const fd = new FormData(form);
          fd.set(
            "items",
            JSON.stringify(
              items.map((i) => ({
                description: i.description,
                quantity: i.quantity,
                unit: i.unit,
                unit_price: i.unitPrice,
              })),
            ),
          );
          startTransition(() => formAction(fd));
        }}
        // onInput ではなく onChange で数える（チケット39）。<select> はブラウザが input → change の順に
        // 別々の合図を出し、その間に React が描き直す。onInput で state を変えると、その描き直しで
        // 制御された <select> が古い値に戻され、続く change で選んだ値が読めなくなる（取引先・敬称が選べない）。
        // React の onChange は select では change、文字入力では input で発火し、各欄の onChange と同じ処理で走る。
        onChange={markDirty}
        className="flex flex-col gap-10"
      >
        <input type="hidden" name="id" value={values.id} />
        <input type="hidden" name="recipient_source" value={source} />
        <input type="hidden" name="client_id" value={source === "client" ? clientId : ""} />
        <input type="hidden" name="student_id" value={source === "student" ? studentId : ""} />

        {/* ── 宛先 ───────────────────────── */}
        <section className="flex flex-col gap-5">
          <h2 className={sectionTitleClass}>宛先</h2>

          <div role="radiogroup" aria-label="宛先の選び方" className="flex gap-2">
            {(
              [
                ["client", "取引先"],
                ["student", "生徒"],
                ["direct", "直接入力"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={source === value}
                onClick={() => {
                  setSource(value);
                  markDirty();
                }}
                className={
                  source === value
                    ? `${sourceTabBase} bg-sky-fill text-white shadow-glow-sky`
                    : `${sourceTabBase} border border-line bg-white/[0.04] text-sub`
                }
              >
                {label}
              </button>
            ))}
          </div>

          {source === "client" && (
            <div className="flex flex-col gap-2">
              <label htmlFor="client_select" className={labelClass}>
                取引先
              </label>
              <select
                id="client_select"
                value={clientId}
                onChange={(ev) => {
                  setClientId(ev.target.value);
                  fillFrom(clients.find((c) => c.id === ev.target.value));
                }}
                className={selectClass}
              >
                <option value="">選んでください</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {clients.length === 0 && (
                <p className="text-[14px] text-sub">
                  取引先がまだありません。設定の「取引先管理」から登録できます。
                </p>
              )}
              {e?.client_id && <p className={errorClass}>{e.client_id}</p>}
            </div>
          )}

          {source === "student" && (
            <div className="flex flex-col gap-2">
              <label htmlFor="student_select" className={labelClass}>
                生徒
              </label>
              <select
                id="student_select"
                value={studentId}
                onChange={(ev) => {
                  setStudentId(ev.target.value);
                  fillFrom(students.find((s) => s.id === ev.target.value));
                }}
                className={selectClass}
              >
                <option value="">選んでください</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {e?.student_id && <p className={errorClass}>{e.student_id}</p>}
            </div>
          )}

          <p className="text-[14px] leading-jp text-sub">
            選ぶと下の宛名・住所に入ります。書類ごとに自由に手直しできます（「◯◯株式会社 経理部」など）。
          </p>

          <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
            <div className="flex flex-col gap-2">
              <label htmlFor="recipient_name" className={labelClass}>
                宛名
              </label>
              <input
                id="recipient_name"
                name="recipient_name"
                type="text"
                value={recipientName}
                onChange={(ev) => setRecipientName(ev.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="recipient_honorific" className={labelClass}>
                敬称
              </label>
              <select
                id="recipient_honorific"
                name="recipient_honorific"
                value={honorific}
                onChange={(ev) => setHonorific(ev.target.value)}
                className={selectClass}
              >
                <option value="">なし</option>
                {HONORIFICS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(e?.recipient_name || e?.recipient_honorific) && (
            <p className={errorClass}>{e?.recipient_name ?? e?.recipient_honorific}</p>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="recipient_address" className={labelClass}>
              住所（任意）
            </label>
            <input
              id="recipient_address"
              name="recipient_address"
              type="text"
              value={address}
              onChange={(ev) => setAddress(ev.target.value)}
              className={inputClass}
            />
          </div>
        </section>

        {/* ── 内容 ───────────────────────── */}
        <section className="flex flex-col gap-5">
          <h2 className={sectionTitleClass}>内容</h2>

          <div className="flex flex-col gap-2">
            <label htmlFor="subject" className={labelClass}>
              件名
            </label>
            <input
              id="subject"
              name="subject"
              type="text"
              value={subject}
              onChange={(ev) => setSubject(ev.target.value)}
              placeholder="ホームページ制作 / パソコン個別レッスン など"
              className={inputClass}
            />
            {e?.subject && <p className={errorClass}>{e.subject}</p>}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="issue_date" className={labelClass}>
                発行日
              </label>
              <input
                id="issue_date"
                name="issue_date"
                type="date"
                required
                value={issueDate}
                onChange={(ev) => changeIssueDate(ev.target.value)}
                className={`${inputClass} tabular-nums`}
              />
              {e?.issue_date && <p className={errorClass}>{e.issue_date}</p>}
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="doc_date" className={labelClass}>
                {dateField.label}
              </label>
              <input
                id="doc_date"
                name="doc_date"
                type="date"
                value={docDate}
                onChange={(ev) => setDocDate(ev.target.value)}
                className={`${inputClass} tabular-nums`}
              />
              {e?.doc_date && <p className={errorClass}>{e.doc_date}</p>}
            </div>
          </div>

          {isReceipt && (
            <>
              <div className="flex flex-col gap-2">
                <label htmlFor="receipt_note" className={labelClass}>
                  但し書き
                </label>
                <input
                  id="receipt_note"
                  name="receipt_note"
                  type="text"
                  defaultValue={values.receiptNote ?? ""}
                  placeholder={defaultReceiptNote(subject) || "◯◯代として"}
                  className={inputClass}
                />
                <p className="text-[14px] leading-jp text-sub">
                  空欄なら「{defaultReceiptNote(subject) || "{件名}代として"}」と印字します。
                </p>
                {e?.receipt_note && <p className={errorClass}>{e.receipt_note}</p>}
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="payment_method" className={labelClass}>
                  お支払方法
                </label>
                <select
                  id="payment_method"
                  name="payment_method"
                  defaultValue={values.paymentMethod ?? ""}
                  className={selectClass}
                >
                  <option value="">記載しない</option>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
                {e?.payment_method && <p className={errorClass}>{e.payment_method}</p>}
              </div>
            </>
          )}
        </section>

        {/* ── 明細 ───────────────────────── */}
        <section className="flex flex-col gap-4">
          <h2 className={sectionTitleClass}>明細</h2>
          <p className="-mt-2 text-[14px] leading-jp text-sub">
            単価は税込で入力します。値引きはマイナスの単価で1行足してください。
          </p>

          {/* PC だけの見出し行。モバイルは各欄の上に小さなラベルを出す */}
          <div
            aria-hidden
            className="hidden grid-cols-[minmax(0,1fr)_84px_72px_120px_104px] gap-2 px-4 text-[14px] font-bold text-sub md:grid"
          >
            <span>品目</span>
            <span>数量</span>
            <span>単位</span>
            <span>単価</span>
            <span className="text-right">金額</span>
          </div>

          <ol className="flex flex-col gap-3">
            {items.map((item, index) => {
              const amount = amounts[index];
              const n = index + 1;
              return (
                <li
                  key={item.key}
                  className="rounded-16 border border-line bg-surface px-4 py-3"
                >
                  {/* モバイル: 品目（1段目）/ 数量・単位・単価（2段目）/ 金額と操作（3段目）
                      PC: 1行に並べる */}
                  <div className="grid grid-cols-3 gap-2 md:grid-cols-[minmax(0,1fr)_84px_72px_120px_104px] md:items-center">
                    <label className="col-span-3 flex flex-col gap-1 md:col-span-1">
                      <span className="text-[14px] font-bold text-sub md:sr-only">
                        品目（{n}行目）
                      </span>
                      <input
                        type="text"
                        required
                        value={item.description}
                        onChange={(ev) => updateItem(item.key, { description: ev.target.value })}
                        className={cellInputClass}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[14px] font-bold text-sub md:sr-only">数量</span>
                      <input
                        type="number"
                        required
                        min="0.01"
                        max="9999.99"
                        step="0.01"
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(ev) => updateItem(item.key, { quantity: ev.target.value })}
                        className={`${cellInputClass} tabular-nums`}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[14px] font-bold text-sub md:sr-only">単位</span>
                      <input
                        type="text"
                        maxLength={10}
                        placeholder="時間"
                        value={item.unit}
                        onChange={(ev) => updateItem(item.key, { unit: ev.target.value })}
                        className={cellInputClass}
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[14px] font-bold text-sub md:sr-only">単価（円）</span>
                      {/* type=number にするのは iOS で「-」の打てるキーボードを出すため（値引き行） */}
                      <input
                        type="number"
                        required
                        step="1"
                        value={item.unitPrice}
                        onChange={(ev) => updateItem(item.key, { unitPrice: ev.target.value })}
                        className={`${cellInputClass} tabular-nums`}
                      />
                    </label>
                    <p className="hidden text-right text-[17px] font-bold tabular-nums text-fg md:block">
                      {amount === null ? "—" : <Yen amount={amount} />}
                    </p>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-[17px] font-bold tabular-nums text-fg md:invisible">
                      <span className="mr-2 text-[14px] text-sub">金額</span>
                      {amount === null ? "—" : <Yen amount={amount} />}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        aria-label={`${n}行目を上へ`}
                        disabled={index === 0}
                        onClick={() => {
                          moveItem(index, -1);
                          markDirty();
                        }}
                        className={moveButtonClass}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`${n}行目を下へ`}
                        disabled={index === items.length - 1}
                        onClick={() => {
                          moveItem(index, 1);
                          markDirty();
                        }}
                        className={moveButtonClass}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        aria-label={`${n}行目を削除`}
                        onClick={() => {
                          removeItem(item.key);
                          markDirty();
                        }}
                        className={removeButtonClass}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {items.length === 0 && (
            <p className="rounded-16 border border-dashed border-line px-4 py-6 text-center text-[17px] text-sub">
              明細がありません。
            </p>
          )}

          <button
            type="button"
            disabled={items.length >= MAX_ITEMS}
            onClick={() => {
              setItems((prev) => [...prev, emptyItem()]);
              markDirty();
            }}
            className="flex min-h-[44px] items-center justify-center self-start rounded-16 border border-line px-5 text-[17px] font-bold text-fg transition active:scale-95 disabled:opacity-40"
          >
            ＋ 行を足す
          </button>
          {e?.items && <p className={errorClass}>{e.items}</p>}

          <div className="flex flex-col items-end gap-1 border-t border-line pt-4">
            <p className="text-[15px] text-sub">合計（税込）</p>
            <p className="text-[28px] font-black tabular-nums text-fg">
              <Yen amount={total} />
            </p>
            {breakdown.mode === "qualified" && (
              <p className="text-[14px] tabular-nums text-sub">
                10%対象 <Yen amount={breakdown.taxableTotal} />（うち消費税 <Yen amount={breakdown.tax} />）
              </p>
            )}
          </div>

          {isReceipt && total >= REVENUE_STAMP_THRESHOLD && (
            <p className="rounded-12 border border-news-line px-4 py-3 text-[15px] leading-jp text-news">
              5万円以上の領収書を紙で渡すときは収入印紙が必要です（PDF をメールや LINE で渡すなら不要）。
            </p>
          )}
        </section>

        {/* ── 備考 ───────────────────────── */}
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitleClass}>備考（任意）</h2>
          <textarea
            id="note"
            name="note"
            aria-label="備考"
            defaultValue={values.note ?? ""}
            className={textareaClass}
          />
          <p className="text-[14px] leading-jp text-sub">書類に印字されます。</p>
        </section>

        {state.formError && <p className={errorBandClass}>{state.formError}</p>}
        {e && Object.keys(e).length > 0 && !state.formError && (
          <p className={errorBandClass}>入力内容を確認してください。</p>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className={`${skyButtonClass} disabled:opacity-60`}
          >
            {pending ? "保存中…" : "下書きを保存"}
          </button>
          {showSaved && !pending && (
            <p role="status" className="text-[17px] font-bold text-done">
              ✓ 保存しました
            </p>
          )}
        </div>
      </form>

      {/* ── 発行 ───────────────────────── */}
      <section className="mt-10 flex flex-col items-start gap-3 border-t border-line pt-6">
        <h2 className={sectionTitleClass}>発行</h2>
        <p className="text-[15px] leading-jp text-fg-body">
          保存した内容で発行します。発行すると番号が付き、以後は編集できません。
        </p>
        <IssueButton
          documentId={values.id}
          docTypeLabel={DOC_TYPE_LABELS[values.docType]}
          disabledReason={
            pending
              ? "保存しています…"
              : dirty
                ? "保存していない変更があります。「下書きを保存」してから発行してください。"
                : null
          }
        />
      </section>
    </>
  );
}
