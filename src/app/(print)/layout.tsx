import type { Metadata } from "next";

// 書類の印刷ページ（チケット36）の route group。
//
// 管理画面の共通シェル（ヘッダー・下部タブ・ダークの面）を持たない、白い紙面だけのページ。
// URL は /documents/[id]/print で (app) の配下と並ぶが、route group が別なのでシェルは継承しない。
// 認証は middleware（matcher は無変更）で管理画面と同じく保護される。
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return children;
}
