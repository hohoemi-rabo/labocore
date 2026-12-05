"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import {
  labelClass,
  inputClass,
  selectClass,
  errorClass,
  errorBandClass,
} from "@/components/v2/form";
import { cardClass, skyButtonClass } from "@/components/v2/styles";
import { updateBusinessSettings, type BusinessFormState } from "./actions";

export type BusinessDefaultValues = {
  owner_name: string;
  postal_code: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  bank_name: string | null;
  bank_branch: string | null;
  bank_account_type: string | null;
  bank_account_number: string | null;
  bank_account_holder: string | null;
  invoice_registration_number: string | null;
};

type FieldName = keyof BusinessDefaultValues;

const sectionTitle = "text-[17px] font-black text-fg";
const hintClass = "text-[14px] leading-relaxed text-sub";

export function BusinessForm({
  defaultValues,
}: {
  defaultValues: BusinessDefaultValues;
}) {
  const [state, formAction, pending] = useActionState<
    BusinessFormState,
    FormData
  >(updateBusinessSettings, {});
  const formRef = useRef<HTMLFormElement>(null);
  // 保存後に入力し直したら「保存しました」を下げる（未保存の変更があるのに完了と出し続けない）
  const [ackedSavedAt, setAckedSavedAt] = useState<number | undefined>();
  const showSaved = state.savedAt !== undefined && state.savedAt !== ackedSavedAt;

  const field = (
    name: FieldName,
    label: string,
    opts: {
      type?: string;
      required?: boolean;
      placeholder?: string;
      autoComplete?: string;
      inputMode?: "numeric" | "tel" | "email";
      numeric?: boolean;
      hint?: string;
    } = {},
  ) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={name} className={labelClass}>
        {label}
        {!opts.required && (
          <span className="ml-2 font-normal text-sub">任意</span>
        )}
      </label>
      <input
        id={name}
        name={name}
        type={opts.type ?? "text"}
        required={opts.required}
        placeholder={opts.placeholder}
        autoComplete={opts.autoComplete ?? "off"}
        inputMode={opts.inputMode}
        defaultValue={defaultValues[name] ?? ""}
        aria-invalid={state.fieldErrors?.[name] ? true : undefined}
        className={opts.numeric ? `${inputClass} tabular-nums` : inputClass}
      />
      {opts.hint && <p className={hintClass}>{opts.hint}</p>}
      {state.fieldErrors?.[name] && (
        <p className={errorClass}>{state.fieldErrors[name]}</p>
      )}
    </div>
  );

  // action={formAction} は使わない（React 19 が返却時に非制御フィールドをリセットするため）。
  // 送信ボタンは1つなので「ログインフォーム型」: type="submit" のまま onSubmit で止めて手動 dispatch。
  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const form = formRef.current;
        if (!form) return;
        startTransition(() => formAction(new FormData(form)));
      }}
      onInput={() => setAckedSavedAt(state.savedAt)}
      className="flex flex-col gap-6"
    >
      <section className={`${cardClass} flex flex-col gap-5 p-5`}>
        <h2 className={sectionTitle}>発行者</h2>
        <p className={hintClass}>
          書類の右上（発行者欄）に載ります。AddZero・教室のどちらの書類にも共通です。
        </p>
        {field("owner_name", "氏名", { required: true, autoComplete: "name" })}
        {field("postal_code", "郵便番号", {
          placeholder: "123-4567",
          inputMode: "numeric",
          autoComplete: "postal-code",
          numeric: true,
        })}
        {field("address", "住所", { autoComplete: "street-address" })}
        {field("phone", "電話番号", {
          type: "tel",
          inputMode: "tel",
          autoComplete: "tel",
          numeric: true,
        })}
        {field("email", "メールアドレス", {
          type: "email",
          inputMode: "email",
          autoComplete: "email",
        })}
      </section>

      <section className={`${cardClass} flex flex-col gap-5 p-5`}>
        <h2 className={sectionTitle}>振込先</h2>
        <p className={hintClass}>
          請求書に載ります。
          <strong className="font-bold text-fg">
            振込先が空のままだと、請求書は発行できません
          </strong>
          （下書きの作成と、見積書・領収書の発行はできます）。
        </p>
        {field("bank_name", "銀行名", { placeholder: "◯◯銀行" })}
        {field("bank_branch", "支店名", { placeholder: "◯◯支店" })}
        <div className="flex flex-col gap-2">
          <label htmlFor="bank_account_type" className={labelClass}>
            口座の種類<span className="ml-2 font-normal text-sub">任意</span>
          </label>
          <select
            id="bank_account_type"
            name="bank_account_type"
            defaultValue={defaultValues.bank_account_type ?? ""}
            className={selectClass}
          >
            <option value="">未設定</option>
            <option value="普通">普通</option>
            <option value="当座">当座</option>
          </select>
          {state.fieldErrors?.bank_account_type && (
            <p className={errorClass}>{state.fieldErrors.bank_account_type}</p>
          )}
        </div>
        {field("bank_account_number", "口座番号", {
          inputMode: "numeric",
          numeric: true,
        })}
        {field("bank_account_holder", "口座名義（カナ）", {
          placeholder: "ホホエミラボ",
        })}
      </section>

      <section className={`${cardClass} flex flex-col gap-5 p-5`}>
        <h2 className={sectionTitle}>インボイス</h2>
        {field("invoice_registration_number", "適格請求書発行事業者の登録番号", {
          placeholder: "T1234567890123",
          numeric: true,
          hint: "設定すると、これから発行する書類が適格請求書の形式になります（発行済みは変わりません）。未登録のあいだは空のままにしてください。",
        })}
      </section>

      {state.formError && <p className={errorBandClass}>{state.formError}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className={`${skyButtonClass} disabled:opacity-60`}
        >
          {pending ? "保存中…" : "保存する"}
        </button>
        {showSaved && !pending && (
          <p role="status" className="text-[17px] font-bold text-done">
            ✓ 保存しました
          </p>
        )}
      </div>
    </form>
  );
}
