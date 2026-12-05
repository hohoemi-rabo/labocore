# 39. 書類の編集で取引先・敬称が選べない不具合の修正

**依存**: 34（下書き編集）
**参照**: SPEC.md §7.11 / CLAUDE.md「フェーズ3の構成」

## 目的

37 の本番の通し確認で、先生から「取引先を選んでも宛名・住所に入らない」と報告があった（2026-12-06・PC の Chrome）。
選んだ直後に取引先の箱が「選んでください」に戻り、宛名・敬称・住所は空のまま。コンソールにエラーは出ない。

## 原因

`DocumentForm` の `<form onInput={markDirty}>`（未保存の変更を数える仕組み・35）。

- `<select>` を選ぶと、ブラウザは `input` → `change` の順に**別々の**イベントを出し、その間にマイクロタスクのチェックポイントが入る
- `onInput` で state を変えると、React がその間に描き直し、**制御された `<select>`（`value={clientId}`）を古い値 `""` に戻す**
- 続く `change` で各欄の `onChange` が走るときには `ev.target.value` が `""` になっており、選んだ値が読めない
- 文字入力・日付は React の `onChange` が `input` イベントで走る（`onInput` と同じ1回の処理）ので影響が無かった。壊れていたのは `<select>` だけ（取引先・生徒・敬称・支払方法）

**手元の確認で見逃した理由**: Playwright の `selectOption` はスクリプトから `input` と `change` を続けて発火するため、
間にマイクロタスクが入らず再現しない。**実際のキー操作（`keyboard.press("ArrowDown")`）なら再現する。**

## Todo

- [x] 再現（ヘッドレス Chromium・本番ビルドとも。`selectOption` では再現せず、キー操作で再現）
- [x] `<form onInput>` を `<form onChange>` に変更（React の `onChange` はバブルし、select では `change`・文字入力では `input` で、各欄の `onChange` と同じ処理の中で走る）
- [x] キー操作で 取引先 → 宛名・敬称・住所が入る / 敬称が変えられる ことを確認
- [x] 「保存していない変更があります」が 敬称（select）・宛名（文字）・発行日（日付）のどれを変えても出ることを確認
- [x] 同じ `onInput` を持つ `settings/business/business-form.tsx` は、select が非制御（`defaultValue`）なので戻されない＝影響なしを確認
- [x] `npm run lint` / `npx tsc --noEmit`
- [x] 本番で先生が取引先を選んで宛名・住所が入ることを確認（37 の通し確認で取引先あての書類を発行できた・2026-12-06）

## 完了条件

- 本番で取引先・生徒・敬称・支払方法の選択が保持され、宛名・住所が流し込まれる
