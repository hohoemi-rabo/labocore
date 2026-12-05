# 32. 事業者情報の設定とブランド定義

**依存**: 31
**参照**: REQUIREMENTS_phase3.md §1・§3「税の扱い」/ CLAUDE.md「CRUD の型」「フォームは手動 dispatch」

## 目的

書類の発行者欄に載る情報（氏名・住所・振込先・登録番号）を先生が画面から編集できるようにする。あわせて2ブランドの表記・色をコード側に一元定義する。

## Todo

- [x] `src/lib/documents/brands.ts` — ブランド定義の単一の置き場
  - `addzero`: 表示名「AddZero」/ 副題「ほほ笑みラボの業務改善サービス」/ URL `https://www.hohoemi-rabo.com/addzero`
  - `classroom`: 表示名「パソコン・スマホ ほほ笑みラボ」/ URL `https://www.hohoemi-rabo.com/`
  - 色は名刺から採り、`tailwind.config.ts` に印刷用トークンとして登録する（インライン hex 禁止）。**深緑 `#00373a`・金 `#bea46b`・生成り `#fbf9f4` で確定**（入稿データの数値は無し・名刺画像からの読み取り値で先生が了承済み 2026-12-05）
  - **ロゴ画像は存在しない**（先生確認済み）。両ブランドとも文字組みで表現する
- [x] `src/lib/documents/tax.ts` — `taxBreakdown(total, mode)`（適格なら `floor(total * 10 / 110)`）と `TaxMode` 型。印刷とプレビューで共用
- [x] `/settings/business` — 事業者情報フォーム（1レコードの更新のみ・ログインフォーム型の手動 dispatch）
  - 登録番号は Zod で `^T\d{13}$`、空なら null。**入力欄の下に「設定すると、これから発行する書類が適格請求書の形式になります（発行済みは変わりません）」**
  - 振込先が空のまま請求書を発行しようとしたら 35 で止める旨を表示
- [x] 設定ハブ（`/settings`）に「事業者情報」のリンクを追加（**「取引先管理」は 33 へ移した**。`main` は即本番なので、画面ができる前に 404 のリンクを出さない）
- [x] lint / tsc / build

## 完了条件

- 設定画面で事業者情報を保存・再表示できる
- 登録番号の形式違いはフィールドエラーになる

## 実装メモ（2026-12-05）

- `brands.ts` は `BRAND_IDS` / `BrandId` / `BRANDS` / `isBrandId`。色は `theme` に**完全なクラス名**で持つ（`bg-doc-green` 等）。`src/lib` は Tailwind の `content` に入っていなかったので、`./src/lib/documents/**/*.ts` を足した（無いと CSS が出力されない）
- 印刷用トークンは `doc-green` / `doc-gold` / `doc-cream`。ダークの管理画面には使わない
- `tax.ts` は `taxBreakdown(total, mode)`（免税は `{mode,total}`、適格は `taxableTotal`・`tax` を足す判別共用体）/ `TaxMode` / `TAX_MODES` / `currentTaxMode(登録番号)`（下書きのプレビュー用。`issue_document()` の判定と同じ）
- 登録番号は空白・ハイフンを除いて大文字に揃えてから `^T\d{13}$` を検査する（区切って打っても通る）
- 郵便番号 `123-4567`（ハイフン任意）/ 電話は数字とハイフン / 口座番号は数字のみ、を検査する。いずれも空欄可
- 保存後は redirect せず同じ画面に「✓ 保存しました」（完了=緑）。入力し直すと消える。`update … .select()` が 0 行なら黙って成功扱いにせずエラーを出す
- 保存時に `/settings/business` と `/documents`（layout）を再検証する（下書きのプレビューは現在の事業者情報を読むため）
