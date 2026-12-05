# 36. 印刷用ページ（A4・2ブランド×3種類）

**依存**: 32・34（35 と並行可）
**参照**: REQUIREMENTS_phase3.md §3・§6 / 名刺 `hohoemi-addzero-raksul.pdf`（リポジトリには入れない）

## 目的

ブラウザの印刷／「PDFとして保存」で、そのまま渡せる A4 の書類を出す。

## Todo

- [ ] route group `(print)` を新設し `/documents/[id]/print` を置く（共通シェルなし・白い紙面）
  - 管理側なので **middleware の保護はそのまま効く**（matcher は変更しない）
  - **`loading.tsx` / `error.tsx` を置く**（29 の申し送り）
  - `robots: noindex`
- [ ] 紙面（`@page { size: A4; margin: 15mm }`）
  - 上部: 書類名（見積書／請求書／領収書）・番号・発行日
  - 左: 宛名＋敬称・住所 / 右: 発行者欄（ブランド表記・氏名・住所・電話・メール・**適格なら登録番号**）
  - 合計金額の大きな表示 → 明細表 → 小計・合計（適格なら「10%対象 ¥X（うち消費税 ¥Y）」）→ 振込先（請求書）／但し書き・受領日（領収書）／有効期限（見積書）→ 備考
  - 下書きは「下書き」、取消は「取消」の透かし
  - 明細が多いときは表のヘッダー行を各ページで繰り返す（`thead { display: table-header-group }`）・行の途中で改ページしない
- [ ] ブランド別の見た目
  - AddZero: 上端に深緑の帯＋金のライン、ロゴは文字組み（「AddZer」＋金の「o」は再現しない・文字のみ）
  - 教室: 生成りの紙色は**印刷では白**にし（プリンタのインク・背景色印刷オフ対策）、深緑の見出しで表現
  - 背景色に意味を持たせない（「背景のグラフィック」オフでも読めること）
- [ ] 画面表示時だけ上部に「印刷・PDFで保存」ボタンと「戻る」（`print:hidden`）
- [ ] `/documents/[id]`（発行済み・取消・下書き）に「印刷・PDF」ボタンを足す（35 から移管。印刷ページと同時に出さないと 404 のリンクになるため）
- [ ] フォント: 既存の Noto Sans JP。書類名だけ明朝にするかは見本を見て判断（足すなら `next/font` でサブセット）
- [ ] 確認: Chrome（PC）/ iPhone Safari / Android Chrome で PDF 保存し、1ページに収まる・文字化けしない・金額が `tabular-nums`

## 完了条件

- 3種類×2ブランドの見本 PDF を先生が確認して OK
- 印刷ダイアログで「背景のグラフィック」オフでも読める

## メモ

- **ロゴ画像はもともと存在しない**（先生確認済み 2026-12-05）。文字組みで完結させ、画像差し込みの仕組みは作らない
- 角印は後日（R2 or `public/` の画像・REQUIREMENTS_phase3 §2 で今回は除外）

## 34 からの申し送り

- 領収書の但し書き（`receipt_note`）は空欄なら null で保存されている。印刷では `defaultReceiptNote(subject)`（`src/lib/documents/doc-types.ts`）で「{件名}代として」を出す
- 明細の金額は `document_items.amount`（保存時に `amount.ts` で計算済み）をそのまま使う。表示名は `DOC_TYPE_LABELS` / `PAYMENT_METHOD_LABELS` / `DOC_DATE_FIELDS[種別].label`
