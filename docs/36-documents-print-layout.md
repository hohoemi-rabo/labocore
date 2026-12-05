# 36. 印刷用ページ（A4・2ブランド×3種類）

**依存**: 32・34（35 と並行可）
**参照**: REQUIREMENTS_phase3.md §3・§6 / 名刺 `hohoemi-addzero-raksul.pdf`（リポジトリには入れない）

## 目的

ブラウザの印刷／「PDFとして保存」で、そのまま渡せる A4 の書類を出す。

## Todo

- [x] route group `(print)` を新設し `/documents/[id]/print` を置く（共通シェルなし・白い紙面）
  - 管理側なので **middleware の保護はそのまま効く**（matcher は変更しない）
  - **`loading.tsx` / `error.tsx` を置く**（29 の申し送り）
  - `robots: noindex`
- [x] 紙面（`@page { size: A4; margin: 15mm }`）
  - 上部: 書類名（見積書／請求書／領収書）・番号・発行日
  - 左: 宛名＋敬称・住所 / 右: 発行者欄（ブランド表記・氏名・住所・電話・メール・**適格なら登録番号**）
  - 合計金額の大きな表示 → 明細表 → 小計・合計（適格なら「10%対象 ¥X（うち消費税 ¥Y）」）→ 振込先（請求書）／但し書き・受領日（領収書）／有効期限（見積書）→ 備考
  - 下書きは「下書き」、取消は「取消」の透かし
  - 明細が多いときは表のヘッダー行を各ページで繰り返す（`thead { display: table-header-group }`）・行の途中で改ページしない
- [x] ブランド別の見た目
  - AddZero: 上端に深緑の帯＋金のライン、ロゴは**名刺と同じ形**（「AddZer」＋金の「o」）。当初は文字のみの予定だったが、先生の要望で名刺のアウトラインから SVG を起こした（実装メモ参照）
  - 教室: 生成りの紙色は**印刷では白**にし（プリンタのインク・背景色印刷オフ対策）、深緑の見出しで表現
  - 背景色に意味を持たせない（「背景のグラフィック」オフでも読めること）
- [x] 画面表示時だけ上部に「印刷・PDFで保存」ボタンと「戻る」（`print:hidden`）
- [x] `/documents/[id]`（発行済み・取消・下書き）に「印刷・PDF」ボタンを足す（35 から移管。印刷ページと同時に出さないと 404 のリンクになるため）
- [x] フォント: 既存の Noto Sans JP。書類名だけ明朝にするかは見本を見て判断（足すなら `next/font` でサブセット）
- [ ] 確認: Chrome（PC）/ iPhone Safari / Android Chrome で PDF 保存し、1ページに収まる・文字化けしない・金額が `tabular-nums`
  - Chrome（ヘッドレス・背景のグラフィックなし）は見本データで確認済み（下記の実装メモ）。**実機の iPhone / Android は未確認**

## 完了条件

- 3種類×2ブランドの見本 PDF を先生が確認して OK
- 印刷ダイアログで「背景のグラフィック」オフでも読める

## メモ

- **ロゴ画像ファイルはもともと存在しない**（先生確認済み 2026-12-05）。画像差し込みの仕組みは作らない。AddZero のロゴだけはインライン SVG（下記）
- 角印は後日（R2 or `public/` の画像・REQUIREMENTS_phase3 §2 で今回は除外）

## 34 からの申し送り

- 領収書の但し書き（`receipt_note`）は空欄なら null で保存されている。印刷では `defaultReceiptNote(subject)`（`src/lib/documents/doc-types.ts`）で「{件名}代として」を出す
- 明細の金額は `document_items.amount`（保存時に `amount.ts` で計算済み）をそのまま使う。表示名は `DOC_TYPE_LABELS` / `PAYMENT_METHOD_LABELS` / `DOC_DATE_FIELDS[種別].label`

## 実装メモ（2026-12-05）

- 構成: `src/app/(print)/layout.tsx`（noindex の pass-through）/ `loading.tsx` / `error.tsx` / `documents/[id]/print/` の
  `page.tsx`（データ取得）・`document-paper.tsx`（紙面。データ取得を持たない表示だけの部品）・`print-toolbar.tsx`（唯一のクライアント部品）
- 発行者情報: 発行済み・取消は `issuer_snapshot`（= 発行時の `to_jsonb(business_settings)`）、下書きはいまの `business_settings`。
  どちらも `src/lib/documents/issuer.ts` の `toIssuer()` で同じ形にそろえる。税モードも同様（発行済みは `tax_mode`・下書きは `currentTaxMode`）
- **情報を背景色に載せない**: ブランドの帯・線はすべて `border` で描く（背景のグラフィックがオフでも刷られる）。
  そのため `brands.ts` の `theme` を塗り前提（`fillClass` 等・未使用だった）から `bandClass` / `bandLineClass` / `accentRuleClass` / `paperClass` に作り替えた
- 教室の生成りは画面だけ（`bg-doc-cream print:bg-white`）。body は全画面ダークなので、`globals.css` の `body:has(.doc-paper-page)` で机の色（`doc-desk`）/ 印刷時は白にする
- 用紙は名前付きページ `@page doc { size: A4; margin: 15mm }` + `.doc-paper { page: doc }`。他の画面の印刷には影響しない
- 透かしは文字色（`text-doc-ink/[.09]`）の `position: fixed`。印刷では各ページに繰り返される
- 紙面の文字は 13〜14px（≒10pt）。管理画面の「本文17px」は画面の規則として紙面には当てない
- 375px の画面では明細表だけ横スクロール（`print:overflow-visible` で印刷には影響しない）
- `<title>` が「PDFとして保存」の既定ファイル名になるので `generateMetadata` で `見積書_Q2026-001_株式会社◯◯御中` の形にした
- 印刷ボタンは `document.fonts.ready` を待ってから `window.print()`（Noto Sans JP は swap 読み込みのため）
- 書類名の明朝は**採用しない**（フォントの追加読み込みを避ける。Noto Sans JP の 900 + 字間で組んだ見本で十分だった）
- 負の金額は `-¥2,000` と出す（`formatYen` を符号付きに修正。既存の呼び出しは正の金額だけなので見た目は変わらない）
- 詳細画面の「印刷・PDF」は全状態で出す。下書きは「保存済みの内容で印刷します」と添える（未保存の変更は載らない）
- 新トークン: `doc-ink` / `doc-sub` / `doc-rule` / `doc-desk`。副ボタン `outlineButtonClass` を `v2/styles.ts` に移して共用

- **AddZero のロゴ**（先生の要望で追加）: 名刺の入稿 PDF の1ページ目を `pdftocairo -svg` で SVG にし、ロゴのアウトライン2つ
  （「AddZer」＋「o」の左上半分 / 「o」の金の部分）だけを取り出して原点へ寄せ、`addzero-logo.tsx` のインライン SVG にした。
  名刺は深緑地に生成りだが、紙面は白地なので文字側は `fill-current`（深緑）・金は `fill-doc-gold`。副題は名刺と同じくロゴの上に置き、色はロゴの「o」と同じ金（`doc-gold`）。名刺の副題の色（淡い金 `#d7ce9a`）は白い紙では読めないため、先生と相談して決めた。
  塗り（fill）なので背景のグラフィックがオフでも刷られる。教室ブランドは文字組みのまま

### 確認したこと

- 見本データ（3種類×2ブランド＋適格・下書き・取消・明細24行）を `DocumentPaper` に流し、ヘッドレス Chromium で PDF 化:
  すべて A4・1ページ（24行は2ページで、2ページ目に表のヘッダーが繰り返される・行の途中で切れない）/ Noto Sans JP が埋め込まれる /
  背景のグラフィックなしでも帯・罫線・透かしが刷られる / 適格のとき登録番号と「10%対象・うち消費税」が出る
- 未ログインで `/documents/[id]/print` を開くと `/login` へ 307（`npm start` で確認）
- 本番デプロイ（2026-12-05・`875bef7`）: Ready。未ログインの `/documents/[id]/print` は `/login` へ 307、デプロイ直後のログにエラーなし。
  先生が本番で印刷ページを開いて「OK」（2026-12-05）
- 見た目の決定（先生と相談）: AddZero のロゴは名刺と同じ形 / 副題「ほほ笑みラボの業務改善サービス」はロゴの「o」・線と同じ金（`doc-gold`。暗い金も試したが元に戻した）/ 教室の「ほほ笑みラボ」は明朝にせず今の文字のまま
- **未確認**: iPhone Safari / Android Chrome の PDF 保存・3種類×2ブランドすべての本番 PDF → 37 の通し確認で行う
