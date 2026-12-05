# 32. 事業者情報の設定とブランド定義

**依存**: 31
**参照**: REQUIREMENTS_phase3.md §1・§3「税の扱い」/ CLAUDE.md「CRUD の型」「フォームは手動 dispatch」

## 目的

書類の発行者欄に載る情報（氏名・住所・振込先・登録番号）を先生が画面から編集できるようにする。あわせて2ブランドの表記・色をコード側に一元定義する。

## Todo

- [ ] `src/lib/documents/brands.ts` — ブランド定義の単一の置き場
  - `addzero`: 表示名「AddZero」/ 副題「ほほ笑みラボの業務改善サービス」/ URL `https://www.hohoemi-rabo.com/addzero`
  - `classroom`: 表示名「パソコン・スマホ ほほ笑みラボ」/ URL `https://www.hohoemi-rabo.com/`
  - 色は名刺から採り、`tailwind.config.ts` に印刷用トークンとして登録する（インライン hex 禁止）。候補: 深緑 `#00373a` 前後・金 `#bea46b` 前後・生成り `#fbf9f4` 前後 → **入稿データの正確な値を先生に確認**
- [ ] `src/lib/documents/tax.ts` — `taxBreakdown(total, mode)`（適格なら `floor(total * 10 / 110)`）と `TaxMode` 型。印刷とプレビューで共用
- [ ] `/settings/business` — 事業者情報フォーム（1レコードの更新のみ・ログインフォーム型の手動 dispatch）
  - 登録番号は Zod で `^T\d{13}$`、空なら null。**入力欄の下に「設定すると、これから発行する書類が適格請求書の形式になります（発行済みは変わりません）」**
  - 振込先が空のまま請求書を発行しようとしたら 35 で止める旨を表示
- [ ] 設定ハブ（`/settings`）に「事業者情報」「取引先管理」のリンクを追加
- [ ] lint / tsc / build

## 完了条件

- 設定画面で事業者情報を保存・再表示できる
- 登録番号の形式違いはフィールドエラーになる
