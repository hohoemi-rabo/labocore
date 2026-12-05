"use client";

import { startTransition, useActionState, useRef } from "react";
import {
  labelClass,
  inputClass,
  selectClass,
  textareaClass,
  errorClass,
  errorBandClass,
} from "@/components/v2/form";
import { sectionTitleClass, skyButtonClass } from "@/components/v2/styles";
import {
  DEFAULT_CLIENT_HONORIFIC,
  HONORIFICS,
} from "@/lib/documents/honorifics";
import type { ClientFormState } from "./actions";

type Action = (
  prevState: ClientFormState,
  formData: FormData,
) => Promise<ClientFormState>;

export type ClientDefaultValues = {
  id?: string;
  name?: string;
  honorific?: string;
  contact_person?: string | null;
  postal_code?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  note?: string | null;
};

// 任意のテキスト入力1つ分。フィールドエラーがあれば下に出す。
function TextField({
  name,
  label,
  type = "text",
  inputMode,
  autoComplete,
  placeholder,
  defaultValue,
  error,
  hint,
}: {
  name: string;
  label: string;
  type?: "text" | "tel" | "email";
  inputMode?: "numeric" | "tel" | "email";
  autoComplete?: string;
  placeholder?: string;
  defaultValue?: string | null;
  error?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={name} className={labelClass}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder}
        defaultValue={defaultValue ?? ""}
        className={inputClass}
      />
      {hint && <p className="text-[14px] leading-jp text-sub">{hint}</p>}
      {error && <p className={errorClass}>{error}</p>}
    </div>
  );
}

export function ClientForm({
  action,
  submitLabel,
  defaultValues,
}: {
  action: Action;
  submitLabel: string;
  defaultValues?: ClientDefaultValues;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const d = defaultValues;
  const e = state.fieldErrors;

  // action={formAction} は使わない（React 19 が返却時に非制御フィールドをリセットするため）。
  // 送信ボタン1つの「ログインフォーム型」: onSubmit で止めて手動 dispatch する。
  return (
    <form
      ref={formRef}
      onSubmit={(ev) => {
        ev.preventDefault();
        const form = formRef.current;
        if (!form) return;
        startTransition(() => formAction(new FormData(form)));
      }}
      className="flex flex-col gap-8"
    >
      {d?.id && <input type="hidden" name="id" value={d.id} />}

      {/* 宛名（必須） */}
      <section className="flex flex-col gap-5">
        <h2 className={sectionTitleClass}>宛名</h2>

        <div className="flex flex-col gap-2">
          <label htmlFor="name" className={labelClass}>
            名称
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            placeholder="株式会社◯◯ / 山田 太郎"
            defaultValue={d?.name}
            className={inputClass}
          />
          {e?.name && <p className={errorClass}>{e.name}</p>}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="honorific" className={labelClass}>
            敬称
          </label>
          <select
            id="honorific"
            name="honorific"
            required
            defaultValue={d?.honorific ?? DEFAULT_CLIENT_HONORIFIC}
            className={selectClass}
          >
            {HONORIFICS.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
          <p className="text-[14px] leading-jp text-sub">
            会社・団体あては「御中」、個人あては「様」
          </p>
          {e?.honorific && <p className={errorClass}>{e.honorific}</p>}
        </div>

        <TextField
          name="contact_person"
          label="担当者名（任意）"
          placeholder="経理部 佐藤さま など"
          defaultValue={d?.contact_person}
          error={e?.contact_person}
        />
      </section>

      {/* 連絡先（任意） */}
      <section className="flex flex-col gap-5">
        <h2 className={sectionTitleClass}>連絡先（任意）</h2>

        <TextField
          name="postal_code"
          label="郵便番号"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="123-4567"
          defaultValue={d?.postal_code}
          error={e?.postal_code}
        />
        <TextField
          name="address"
          label="住所"
          defaultValue={d?.address}
          error={e?.address}
        />
        <TextField
          name="phone"
          label="電話"
          type="tel"
          defaultValue={d?.phone}
          error={e?.phone}
        />
        <TextField
          name="email"
          label="メール"
          type="email"
          defaultValue={d?.email}
          error={e?.email}
        />
      </section>

      {/* メモ（任意） */}
      <section className="flex flex-col gap-5">
        <h2 className={sectionTitleClass}>メモ（任意）</h2>
        <textarea
          id="note"
          name="note"
          aria-label="メモ"
          defaultValue={d?.note ?? ""}
          className={textareaClass}
        />
        <p className="text-[14px] leading-jp text-sub">
          自分用のメモです。書類には印刷されません。
        </p>
      </section>

      {state.formError && <p className={errorBandClass}>{state.formError}</p>}

      <button
        type="submit"
        disabled={pending}
        className={`${skyButtonClass} self-start disabled:opacity-60`}
      >
        {pending ? "保存中…" : submitLabel}
      </button>
    </form>
  );
}
