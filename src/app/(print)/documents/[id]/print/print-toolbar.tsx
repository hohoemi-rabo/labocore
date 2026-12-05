"use client";

import Link from "next/link";

// 画面で開いたときだけ出す操作列（印刷・PDF には刷られない）。
// 印刷ページで唯一のクライアント部品。
export function PrintToolbar({ backHref }: { backHref: string }) {
  async function handlePrint() {
    // Noto Sans JP は display: swap で読み込むため、読み込み前に印刷するとフォールバック書体で刷られる。
    // 文字の差し替わりで改ページ位置もずれるので、揃ってから印刷ダイアログを開く。
    await document.fonts?.ready;
    window.print();
  }

  return (
    <div className="mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 print:hidden">
      <Link
        href={backHref}
        className="inline-flex min-h-[44px] items-center px-1 text-[17px] font-bold text-doc-green active:scale-95"
      >
        ‹ 戻る
      </Link>
      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex min-h-[44px] items-center rounded-pill border-2 border-doc-green bg-doc-green px-6 text-[17px] font-bold text-white active:scale-95"
      >
        印刷・PDFで保存
      </button>
    </div>
  );
}
