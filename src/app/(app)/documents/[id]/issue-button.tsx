"use client";

import { startTransition, useActionState, useRef } from "react";
import { errorBandClass } from "@/components/v2/form";
import { skyButtonClass } from "@/components/v2/styles";
import { issueDocument } from "../actions";

// 下書きの「発行する」ボタンと確認ダイアログ（REQUIREMENTS_phase3 §4）。
//
// v2/confirm-dialog.tsx は使わない: あちらは破壊的操作用のローズ色で、Server Action を
// 素の <form action> に直結するため、事前チェックの失敗（宛名なし・振込先なし）を
// ダイアログ内に出せない。ここでは useActionState で結果を受けて、ダイアログの中に出す。
// 自前の <form> も持たない（DocumentForm の <form> の外に置くが、入れ子の心配をなくす）。

export function IssueButton({
  documentId,
  docTypeLabel,
  disabledReason,
}: {
  documentId: string;
  docTypeLabel: string;
  /** 押せない理由（未保存の変更があるなど）。null なら押せる */
  disabledReason: string | null;
}) {
  const [state, action, pending] = useActionState(issueDocument, {});
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        disabled={disabledReason !== null}
        onClick={() => dialogRef.current?.showModal()}
        className={`${skyButtonClass} disabled:opacity-40`}
      >
        この{docTypeLabel}を発行する
      </button>
      {disabledReason && <p className="text-[15px] leading-jp text-sub">{disabledReason}</p>}

      <dialog
        ref={dialogRef}
        className="m-auto w-[90vw] max-w-[420px] rounded-20 border border-line bg-card p-6 font-jp text-fg shadow-elev-3 [&::backdrop]:bg-black/60"
      >
        <h2 className="text-[21px] font-black">{docTypeLabel}を発行しますか？</h2>
        <p className="mt-2 text-[17px] leading-jp text-fg-body">
          発行すると番号が付き、編集できなくなります。直したいときは「取消」して複製から出し直します。
        </p>

        {state.error && <p className={`${errorBandClass} mt-4`}>{state.error}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="flex min-h-[44px] items-center justify-center rounded-16 border border-line px-5 text-[17px] font-bold text-fg transition active:scale-95"
          >
            キャンセル
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              const fd = new FormData();
              fd.set("id", documentId);
              // 成功時は Server Action が redirect し、ページごと発行済みの表示に替わる
              startTransition(() => action(fd));
            }}
            className={`${skyButtonClass} disabled:opacity-60`}
          >
            {pending ? "発行中…" : "発行する"}
          </button>
        </div>
      </dialog>
    </>
  );
}
