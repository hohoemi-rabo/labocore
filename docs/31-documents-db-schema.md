# 31. 書類機能の DB スキーマ（取引先・事業者情報・書類・明細・採番）

**依存**: なし
**参照**: REQUIREMENTS_phase3.md §3〜§5・§8 / SPEC.md §4.8（RLS とデフォルト権限）
**マイルストーン**: M4（書類）

## 目的

見積書・請求書・領収書のデータモデルを追加する。発行時のスナップショットと、欠番を作らない採番を DB 側で担保する。

## Todo

- [ ] `business_settings`（事業者情報・**1行だけ**）: `id int PK CHECK (id = 1)` / `owner_name` / `postal_code` / `address` / `phone` / `email` / `bank_name` / `bank_branch` / `bank_account_type`（普通・当座）/ `bank_account_number` / `bank_account_holder`（カナ）/ `invoice_registration_number` text NULL CHECK `^T\d{13}$` / `updated_at`
  - 初期行を名刺の内容で投入（氏名・住所・電話・メール）。**振込先は空で入れる**（先生が後で設定画面から入れる。それまで請求書の発行は 35 の事前チェックで止まる）
- [ ] `clients`（取引先）: `id` / `name` NOT NULL / `honorific` CHECK in ('御中','様') / `contact_person` / `postal_code` / `address` / `phone` / `email` / `note` / `is_active` / `created_at`
- [ ] `documents`:
  - `id` / `doc_type` CHECK in ('quote','invoice','receipt') / `brand` CHECK in ('addzero','classroom') / `status` CHECK in ('draft','issued','void') 既定 draft
  - `doc_number` text NULL **UNIQUE**（発行時に採番）/ `issue_date` date / `due_date` date NULL（見積=有効期限・請求=支払期限）/ `paid_date` date NULL（領収=受領日）/ `payment_method` NULL
  - `client_id` NULL FK→clients / `student_id` NULL FK→students / `recipient_name` NOT NULL / `recipient_honorific` / `recipient_address`
  - `subject` / `receipt_note`（但し書き）/ `note`（備考）
  - `tax_mode` CHECK in ('exempt','qualified') NULL（発行時に確定）/ `issuer_snapshot` jsonb NULL（発行時に `business_settings` を丸ごとコピー）
  - `source_document_id` NULL FK→documents（変換元）/ `total_amount` int（明細合計のキャッシュ・一覧表示用）/ `issued_at` / `voided_at` / `created_at` / `updated_at`
  - CHECK: `status <> 'draft'` なら `doc_number`・`tax_mode`・`issuer_snapshot` が NOT NULL
- [ ] `document_items`: `id` / `document_id` FK ON DELETE CASCADE / `sort_order` int / `description` NOT NULL / `quantity` numeric(10,2) / `unit` text / `unit_price` int / `amount` int
  - `idx_document_items_document (document_id, sort_order)`
- [ ] `document_counters`（`doc_type`, `year`, `last_no`, PK(doc_type, year)）
- [ ] 関数 `issue_document(p_id uuid) returns documents`（**SECURITY INVOKER**）: draft 確認 → カウンタを `insert … on conflict do update set last_no = last_no + 1 returning` で原子的に進める → 番号・`tax_mode`（登録番号の有無）・`issuer_snapshot`・`total_amount`・`issued_at` を1トランザクションで確定
  - 年は `issue_date` の年（JST の日付をそのまま入れている前提）
  - `search_path` を固定する（アドバイザの WARN を出さない）
- [ ] 全新テーブル: **`create table` と `enable row level security` を同一マイグレーションに**入れ、`authenticated_all`（initplan パターン）だけを付ける。**anon ポリシーは付けない**
- [ ] FK 列のインデックス（`client_id` / `student_id` / `source_document_id`）。`documents (status, issue_date desc)`
- [ ] `database.types.ts` を再生成
- [ ] セキュリティ・パフォーマンスアドバイザで新規 WARN が無いこと

## 完了条件

- anon キーで新テーブルが1行も読めない・書けない
- 同時に2件発行しても番号が重複・欠番しない（SQL で確認）
- 発行後に `business_settings` を変えても `issuer_snapshot` が変わらない

## メモ

- 金額はすべて**税込の円・整数**。消費税額は保存せず、印刷時に `tax_mode` から導出する（集計テーブルを持たない既存方針と同じ）
- 振込先は個人情報寄りだが、env ではなく DB（RLS で authenticated のみ）に置く。設定画面から変えられることを優先
