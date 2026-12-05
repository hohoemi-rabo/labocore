"use client";

import { useEffect } from "react";

// 印刷ページが throw したときの受け皿（29 の申し送り）。
// digest はサーバーログ（vercel logs）と突き合わせるためのキー。
export default function PrintError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[print] 書類の印刷ページの描画に失敗しました:", error);
  }, [error]);

  return (
    <div className="doc-paper-page px-4 py-10">
      <div className="mx-auto flex max-w-[480px] flex-col items-center gap-4 bg-white px-6 py-12 text-center">
        <p className="text-[21px] font-black">読み込みに失敗しました</p>
        <p className="text-[17px] leading-jp text-doc-sub">
          通信状況を確認して、もう一度お試しください。
          {error.digest && (
            <span className="mt-1 block text-[14px] tabular-nums">エラーID: {error.digest}</span>
          )}
        </p>
        <button
          type="button"
          onClick={reset}
          className="min-h-[44px] rounded-pill border-2 border-doc-green px-6 font-bold text-doc-green active:scale-95"
        >
          もう一度読み込む
        </button>
      </div>
    </div>
  );
}
