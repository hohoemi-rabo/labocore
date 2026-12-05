// 印刷ページのローディング境界（29 の申し送り: 無いとタップしても無反応に見える）。
// 紙面と同じ白い面で出す（管理画面のダークのスケルトンを出すと一瞬黒く光る）。
export default function PrintLoading() {
  return (
    <div className="doc-paper-page px-4 py-6" aria-busy="true">
      <div className="mx-auto h-[70vh] w-full max-w-[210mm] animate-pulse bg-white" aria-hidden />
      <p className="sr-only">読み込んでいます</p>
    </div>
  );
}
