# 31. 書類機能の DB スキーマ（取引先・事業者情報・書類・明細・採番）

**依存**: なし
**参照**: REQUIREMENTS_phase3.md §3〜§5・§8 / SPEC.md §4.8（RLS とデフォルト権限）
**マイルストーン**: M4（書類）

## 目的

見積書・請求書・領収書のデータモデルを追加する。発行時のスナップショットと、欠番を作らない採番を DB 側で担保する。

## Todo

- [x] `business_settings`（事業者情報・**1行だけ**）: `id int PK CHECK (id = 1)` / `owner_name` / `postal_code` / `address` / `phone` / `email` / `bank_name` / `bank_branch` / `bank_account_type`（普通・当座）/ `bank_account_number` / `bank_account_holder`（カナ）/ `invoice_registration_number` text NULL CHECK `^T\d{13}$` / `updated_at`
  - 初期行を名刺の内容で投入（氏名・住所・電話・メール）。**振込先は空で入れる**（先生が後で設定画面から入れる。それまで請求書の発行は 35 の事前チェックで止まる）
- [x] `clients`（取引先）: `id` / `name` NOT NULL / `honorific` CHECK in ('御中','様') / `contact_person` / `postal_code` / `address` / `phone` / `email` / `note` / `is_active` / `created_at`
- [x] `documents`:
  - `id` / `doc_type` CHECK in ('quote','invoice','receipt') / `brand` CHECK in ('addzero','classroom') / `status` CHECK in ('draft','issued','void') 既定 draft
  - `doc_number` text NULL **UNIQUE**（発行時に採番）/ `issue_date` date / `due_date` date NULL（見積=有効期限・請求=支払期限）/ `paid_date` date NULL（領収=受領日）/ `payment_method` NULL
  - `client_id` NULL FK→clients / `student_id` NULL FK→students / `recipient_name` NOT NULL / `recipient_honorific` / `recipient_address`
  - `subject` / `receipt_note`（但し書き）/ `note`（備考）
  - `tax_mode` CHECK in ('exempt','qualified') NULL（発行時に確定）/ `issuer_snapshot` jsonb NULL（発行時に `business_settings` を丸ごとコピー）
  - `source_document_id` NULL FK→documents（変換元）/ `total_amount` int（明細合計のキャッシュ・一覧表示用）/ `issued_at` / `voided_at` / `created_at` / `updated_at`
  - CHECK: `status <> 'draft'` なら `doc_number`・`tax_mode`・`issuer_snapshot` が NOT NULL
- [x] `document_items`: `id` / `document_id` FK ON DELETE CASCADE / `sort_order` int / `description` NOT NULL / `quantity` numeric(10,2) / `unit` text / `unit_price` int / `amount` int
  - `idx_document_items_document (document_id, sort_order)`
- [x] `document_counters`（`doc_type`, `year`, `last_no`, PK(doc_type, year)）
- [x] 関数 `issue_document(p_id uuid) returns documents`（**SECURITY INVOKER**）: draft 確認 → カウンタを `insert … on conflict do update set last_no = last_no + 1 returning` で原子的に進める → 番号・`tax_mode`（登録番号の有無）・`issuer_snapshot`・`total_amount`・`issued_at` を1トランザクションで確定
  - 年は `issue_date` の年（JST の日付をそのまま入れている前提）
  - `search_path` を固定する（アドバイザの WARN を出さない）
- [x] 全新テーブル: **`create table` と `enable row level security` を同一マイグレーションに**入れ、`authenticated_all`（initplan パターン）だけを付ける。**anon ポリシーは付けない**
- [x] FK 列のインデックス（`client_id` / `student_id` / `source_document_id`）。`documents (status, issue_date desc)`
- [x] `database.types.ts` を再生成
- [x] セキュリティ・パフォーマンスアドバイザで新規 WARN が無いこと

## 完了条件

- anon キーで新テーブルが1行も読めない・書けない
- 同時に2件発行しても番号が重複・欠番しない（SQL で確認）
- 発行後に `business_settings` を変えても `issuer_snapshot` が変わらない

## メモ

- 金額はすべて**税込の円・整数**。消費税額は保存せず、印刷時に `tax_mode` から導出する（集計テーブルを持たない既存方針と同じ）
- 振込先は個人情報寄りだが、env ではなく DB（RLS で authenticated のみ）に置く。設定画面から変えられることを優先

## 実装メモ（2026-12-05・マイグレーション `create_documents_schema`）

チケット本文に無かった小さな決定:

- `payment_method` は CHECK in (`'cash'`, `'bank_transfer'`)。表示名（現金・振込）はアプリ側で持つ
- `clients.honorific` は NOT NULL 既定 `'御中'`。`documents.recipient_honorific` は NULL 可（CHECK のみ）
- `documents.issue_date` は NOT NULL・既定 `(now() AT TIME ZONE 'Asia/Tokyo')::date`（DB が UTC のため）
- 追加の CHECK: `client_id` と `student_id` は同時に入れない / 発行済み・取消は `issued_at` も必須 / 取消は `voided_at` 必須
- `total_amount` は NOT NULL 既定 0、`quantity` は既定 1。`document_items.amount` の計算（1円未満切り捨て）は**アプリ側**（34）
- 採番の連番は `lpad(n, greatest(3, length(n)))` — 1000件目以降も桁を切り詰めない
- `issue_document` は `public, anon` から EXECUTE を剥がし `authenticated` だけに付与（anon が呼ぶと `permission denied`）
- 事業者情報の存在チェックのみ関数で行う。**振込先未設定で請求書を止めるのは 35 のアプリ側**
- 失敗時のエラーコード: 対象なし = `P0002` / draft 以外 = `P0001`（35 の Server Action でこれを見て文言を出す）

検証結果（テストデータは年 2099 で作り、検証後に書類・カウンタとも削除済み。本番は書類 0 件・カウンタ 0 件）:

- 連続発行で `I2099-001`〜`012` が欠番・重複なし。発行後に例外で巻き戻したトランザクションは番号を消費しない（カウンタ据え置き）
- 発行済みの再発行は `P0001` で拒否。`status='issued'` でスナップショット無しの INSERT は CHECK で拒否
- 登録番号を入れて発行 → `qualified`・snapshot に登録番号。その後に事業者情報を変えても既発行の `issuer_snapshot` は不変
- anon キー: 5テーブルとも GET は `[]`、INSERT は 401/RLS 違反、PATCH は 0 行、RPC は `permission denied`
- アドバイザ: 新規 WARN なし（残る WARN は既存の漏洩パスワード保護のみ）。新インデックスの「unused」INFO は作成直後のため想定内
- ⚠️ **真の同時実行（2セッション並行）は検証できていない。** Supabase MCP の `execute_sql` が呼び出しを直列化し、ローカルに DB 直結の接続情報も無いため。保証は PostgreSQL の `INSERT … ON CONFLICT DO UPDATE` の原子性（カウンタ行の行ロック → 後続は待って確定値を読む）と、書類行の `FOR UPDATE` に依っている。35 で発行ボタンを実装したら、2タブから同時に押して重複しないことを確認する
