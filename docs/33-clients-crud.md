# 33. 取引先管理（CRUD）

**依存**: 31・32
**参照**: REQUIREMENTS_phase3.md §5 / CLAUDE.md「CRUD の型」（生徒管理と同じ形）

## 目的

AddZero のお客さま（会社・個人事業主）を登録しておき、書類作成時に選べるようにする。

## Todo

- [x] `/settings/clients`（一覧・検索）/ `new` / `[id]/edit` / `actions.ts` / `client-form.tsx`
  - 項目: 名称・敬称（御中／様。既定は御中）・担当者名・郵便番号・住所・電話・メール・メモ
  - 任意項目は `nullIfEmpty`、Zod `safeParse` → `toFieldErrors`
  - 削除は論理削除＋ `v2/confirm-dialog.tsx`
- [x] 設定ハブ（`/settings`）に「取引先管理」のリンクを追加（32 から移管）
- [x] ~~取引先の詳細から、その取引先の書類一覧へ飛べるリンク（`/documents?client=…`）~~ → **34 へ移した**（`/documents` は 34 で作る。`main` は即本番なので、画面ができる前に 404 のリンクを出さない＝32 と同じ判断）
- [x] lint / tsc / build

## 完了条件

- 取引先を登録・編集・論理削除できる。削除しても発行済み書類の宛名は残る（スナップショット）

## 実装メモ（2026-12-05）

- 画面: 一覧（`/settings/clients`・名称/担当者名で絞り込み）/ 詳細（`[id]`）/ 新規（`new`）/ 編集（`[id]/edit`・削除の確認ダイアログもここ）。生徒管理と同じ形
- 敬称の集合は `src/lib/documents/honorifics.ts`（`HONORIFICS` / `DEFAULT_CLIENT_HONORIFIC`）。DB の CHECK（`clients.honorific`・`documents.recipient_honorific`）と同じなので、34 の宛先フォームでもここを使う
- 郵便番号・電話・メールの任意項目スキーマを `src/lib/form.ts`（`optionalText` / `optionalMatching` / `optionalPostalCode` / `optionalPhone` / `optionalEmail`）へ移し、事業者情報（32）と共用にした
- 保存・削除時は `/settings/clients` と `/documents` を `"layout"` で再検証（34 の宛先候補に出るため）
- 更新が 0 行なら黙って成功扱いにせずエラーを返す（32 と同じ）
- 削除済みの取引先: 一覧と宛先候補から外れる。詳細は URL 直打ちなら開け「削除済み」と出す。編集画面は 404
