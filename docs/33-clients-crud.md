# 33. 取引先管理（CRUD）

**依存**: 31・32
**参照**: REQUIREMENTS_phase3.md §5 / CLAUDE.md「CRUD の型」（生徒管理と同じ形）

## 目的

AddZero のお客さま（会社・個人事業主）を登録しておき、書類作成時に選べるようにする。

## Todo

- [ ] `/settings/clients`（一覧・検索）/ `new` / `[id]/edit` / `actions.ts` / `client-form.tsx`
  - 項目: 名称・敬称（御中／様。既定は御中）・担当者名・郵便番号・住所・電話・メール・メモ
  - 任意項目は `nullIfEmpty`、Zod `safeParse` → `toFieldErrors`
  - 削除は論理削除＋ `v2/confirm-dialog.tsx`
- [ ] 設定ハブ（`/settings`）に「取引先管理」のリンクを追加（32 から移管）
- [ ] 取引先の詳細から、その取引先の書類一覧へ飛べるリンク（`/documents?client=…`）
- [ ] lint / tsc / build

## 完了条件

- 取引先を登録・編集・論理削除できる。削除しても発行済み書類の宛名は残る（スナップショット）
