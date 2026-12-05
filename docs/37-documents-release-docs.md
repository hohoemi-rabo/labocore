# 37. 本番確認とドキュメント同期

**依存**: 31〜36

## 目的

書類機能を本番で通しで確認し、SPEC.md・CLAUDE.md を as-built に同期する。

## Todo

- [x] 本番で 取引先登録 → 見積書作成 → 発行 → 請求書に変換 → 発行 → 領収書に変換 → 発行 → 各 PDF 保存 を通しで確認（PC・スマホ）
  - **確認用に作ったデータは消してから終わる**（発行済みは削除しない設計なので、確認は本番データを汚さない方法で行う: 下書きまでで止める or 確認後に SQL で該当行と `document_counters` を戻す。手順を先に決める）
- [x] `/documents` 配下と `/settings/{business,clients}` が本番で 500 にならない（`vercel logs`）
- [x] SPEC.md に §4（新テーブル）・§7（画面）・§8（Server Action）を追記
- [x] CLAUDE.md の「いまの状況」「チケット運用」「構成」を更新
- [x] REQUIREMENTS_phase2.md §2 の「見積書・請求書・領収書」を「フェーズ3で実装済み」に更新

## 完了条件

- 本番で3種類×2ブランドの PDF が出せる
- ドキュメントと実装に乖離がない

## 実装メモ（2026-12-05）

### 済んだこと

- 未ログインで `/documents`・`/documents/new`・`/documents/[id]`・`/documents/[id]/print`・`/settings/business`・`/settings/clients`・`/settings/clients/new` がすべて `/login` へ 307（本番）
- Vercel の runtime errors（直近7日）: 0件。先生が本番で印刷ページを開いた分も含めてエラーなし
- 本番 DB の状態（確認前）: **書類0件・明細0件・カウンタ0件・取引先0件**・事業者情報1行（住所あり・**振込先は未設定**・登録番号なし）
- ドキュメント同期: SPEC.md（§1・§4.8〜4.14・§5 の 7〜11・§7 冒頭・§7.5・§7.11〜7.14・§8・§10・§11・§12・§13）/ CLAUDE.md（概要・いまの状況・チケット運用・「フェーズ3の構成（31〜37）」を新設し、状況欄の申し送りをそこへ移した）/ REQUIREMENTS_phase2.md §2

### 本番の通し確認の手順（先生）

**本物の書類を出し始める前に行う**（確認用の番号を後片付けで戻すため、途中に本物の発行を挟まない）。

1. **事業者情報に振込先を入れる**（`/settings` → 事業者情報）。未設定のままだと請求書の発行で「振込先が設定されていないため…」と止まる（これ自体も確認項目）
2. 取引先を1件登録する。**名称の頭に `【テスト】` を付ける**（例「【テスト】株式会社サンプル」）
3. 見積書（AddZero）を作る → 宛先にその取引先 → 明細2行（うち1行は値引きのマイナス単価）→ 保存 → 発行（`Q2026-001`）
4. 「請求書に変換」→ 保存 → 発行（`I2026-001`）→「領収書に変換」→ 保存 → 発行（`R2026-001`）
5. 同じ流れを**教室ブランド**でも行う。生徒を宛先に選んだ場合は、宛名の頭に `【テスト】` を手で足す（後片付けの目印）
6. 6枚それぞれ「印刷・PDF」→ PDF 保存（PC・iPhone Safari・Android Chrome）。ファイル名・A4 1枚・ロゴ・帯が出るか
7. 2タブ同時発行: 下書きを2つ作り、2つのタブでほぼ同時に発行 → 番号が連番（重複・欠番なし）
8. 1枚を取消 → 印刷で「取消」の透かし → 複製で下書きができる

### 後片付け（Claude が SQL で行う）

まず対象を一覧して先生と照合してから消す:

```sql
select doc_number, doc_type, brand, status, recipient_name from documents order by created_at;
select name from clients;
```

```sql
begin;
-- 確認用の書類（明細は CASCADE。変換元⇄変換先は同じ文で消えるので FK に掛からない）
delete from documents where recipient_name like '【テスト】%';
delete from clients where name like '【テスト】%';
-- カウンタを残った発行済み書類から作り直す（確認前は0件なので、すべて消えるのが正しい）
delete from document_counters c
 where not exists (select 1 from documents d
                    where d.doc_type = c.doc_type and d.doc_number is not null
                      and extract(year from d.issue_date)::int = c.year);
update document_counters c
   set last_no = (select max(split_part(d.doc_number, '-', 2)::int) from documents d
                   where d.doc_type = c.doc_type and d.doc_number is not null
                     and extract(year from d.issue_date)::int = c.year);
commit;
```

- 消したあとに `documents` / `document_counters` / `clients` が0件（または本物だけ）であることを確かめる
- 事業者情報（振込先）は本物なので**戻さない**

### 結果（2026-12-06）

- 先生が本番で通し確認を完了（AddZero 3枚・教室 3枚の発行、変換、取消（透かし）、複製、PDF 保存）。途中で select が選べない不具合が見つかり 39 で修正した
- 後片付け: 確認用の書類9件（発行済み7・取消1・下書き1。教室ブランド分は生徒さんの名前のまま作られていたため、目印ではなく番号と日付で特定し、先生に全件テストであることを確認してから削除）・取引先1件・カウンタ3行を削除。**削除後は 書類0件・明細0件・カウンタ0件・取引先0件**。事業者情報は本物なので残した
- 教訓: 宛名に目印を付ける運用は守られにくい（生徒を選ぶと名前が自動で入るため）。次に本番で確認するときは、**確認前の件数を控えておき、確認後に「増えた分」を番号・作成日時で特定して照合する**ほうが確実
