"use client";

import { startTransition, useActionState } from "react";
import { errorBandClass } from "@/components/v2/form";
import { skyButtonClass } from "@/components/v2/styles";
import { CONVERT_TARGETS, DOC_TYPE_LABELS, type DocType } from "@/lib/documents/doc-types";
import { deriveDocument } from "../actions";

// 発行済み・取消の書類から新しい下書きを作るボタン（変換・複製）。
// 成功すると Server Action が新しい下書きの /documents/[id] へ redirect する。
// 失敗はボタンの下に出す（素の <form action> だと結果を受け取れないため useActionState）。

const outlineButtonClass =
  "flex min-h-[44px] items-center justify-center rounded-16 border border-line px-5 text-[17px] font-bold text-fg transition active:scale-95 disabled:opacity-60";

export function DeriveButtons({
  documentId,
  docType,
  canConvert,
}: {
  documentId: string;
  docType: DocType;
  /** 変換は発行済みだけ（取消した見積から請求書は作らない）。複製は取消からもできる */
  canConvert: boolean;
}) {
  const [state, action, pending] = useActionState(deriveDocument, {});

  function run(to: DocType) {
    const fd = new FormData();
    fd.set("id", documentId);
    fd.set("to", to);
    startTransition(() => action(fd));
  }

  const targets = canConvert ? CONVERT_TARGETS[docType] : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {targets.map((to) => (
          <button
            key={to}
            type="button"
            disabled={pending}
            onClick={() => run(to)}
            className={`${skyButtonClass} disabled:opacity-60`}
          >
            {DOC_TYPE_LABELS[to]}にする
          </button>
        ))}
        <button
          type="button"
          disabled={pending}
          onClick={() => run(docType)}
          className={outlineButtonClass}
        >
          複製
        </button>
      </div>
      {pending && <p className="text-[15px] text-sub">新しい下書きを作っています…</p>}
      {state.error && <p className={errorBandClass}>{state.error}</p>}
    </div>
  );
}
