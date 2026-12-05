"use client";

import { startTransition, useActionState, useRef } from "react";
import { labelClass, errorBandClass } from "@/components/v2/form";
import { skyButtonClass } from "@/components/v2/styles";
import { BRANDS, BRAND_IDS } from "@/lib/documents/brands";
import { DOC_TYPES, DOC_TYPE_LABELS } from "@/lib/documents/doc-types";
import { createDocumentDraft } from "../actions";

// 選択肢1つ分（ラジオをピルに見せる）。選択状態は色だけでなく ✓ でも示す
const optionClass =
  "flex min-h-[56px] cursor-pointer items-center justify-between gap-3 rounded-16 border border-line px-4 text-[17px] font-bold text-fg transition has-[:checked]:border-accent has-[:checked]:bg-white/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent";

function Choice({
  name,
  value,
  label,
  sub,
  defaultChecked,
}: {
  name: string;
  value: string;
  label: string;
  sub?: string | null;
  defaultChecked?: boolean;
}) {
  return (
    <label className={optionClass}>
      <input
        type="radio"
        name={name}
        value={value}
        required
        defaultChecked={defaultChecked}
        className="peer sr-only"
      />
      <span className="flex flex-col py-2">
        {label}
        {sub && <span className="text-[14px] font-medium text-sub">{sub}</span>}
      </span>
      <span aria-hidden className="hidden text-accent peer-checked:inline">
        ✓
      </span>
    </label>
  );
}

export function NewDocumentForm() {
  const [state, formAction, pending] = useActionState(createDocumentDraft, {});
  const formRef = useRef<HTMLFormElement>(null);

  // 送信ボタン1つの「ログインフォーム型」。action 属性は付けない（React 19 のリセット回避）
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
      <fieldset className="flex flex-col gap-3">
        <legend className={`${labelClass} mb-3`}>書類の種類</legend>
        {DOC_TYPES.map((t) => (
          <Choice key={t} name="doc_type" value={t} label={DOC_TYPE_LABELS[t]} />
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${labelClass} mb-3`}>ブランド（書類の見た目）</legend>
        {BRAND_IDS.map((b) => (
          <Choice
            key={b}
            name="brand"
            value={b}
            label={BRANDS[b].name}
            sub={BRANDS[b].subtitle}
            defaultChecked={b === "addzero"}
          />
        ))}
      </fieldset>

      {state.formError && <p className={errorBandClass}>{state.formError}</p>}

      <button
        type="submit"
        disabled={pending}
        className={`${skyButtonClass} self-start disabled:opacity-60`}
      >
        {pending ? "作成中…" : "下書きを作る"}
      </button>
    </form>
  );
}
