// 曜日ラベル（0=日〜6=土）。DB の weekday(int) と対応。
export const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"] as const;

// Postgres time("HH:MM:SS") を "HH:MM–HH:MM" の表示に整形する。
export const formatTimeRange = (start: string, end: string) =>
  `${start.slice(0, 5)}–${end.slice(0, 5)}`;

// 金額を日本円表記に（DESIGN §2: カンマ区切りは toLocaleString('ja-JP')）。
// ¥ を数字より小さく muted に見せたい表示箇所では <Yen> コンポーネントを使う。
// 負の金額（書類の値引き行）は符号を ¥ の前に出す（"¥-1,000" ではなく "-¥1,000"）
export const formatYen = (amount: number) =>
  `${amount < 0 ? "-" : ""}¥${Math.abs(amount).toLocaleString("ja-JP")}`;

// "2026-07" → "2026年7月"
export const formatMonthJa = (ym: string) => {
  const [y, m] = ym.split("-");
  return `${y}年${Number(m)}月`;
};

// "2026-07" を delta ヶ月ずらす。カレンダー月なので UTC 基準で算出。
export const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

// "1950-03-15" → "1950年3月15日"
export const formatDateJa = (date: string) => {
  const [y, m, d] = date.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
};

// JST の今日を "YYYY-MM-DD" で返す。過去/今後判定・当日判定に使う。
// sv-SE ロケールは ISO 形式（YYYY-MM-DD）を返す。
export const todayJst = () => jstDateOf(new Date());

// 時刻（timestamptz の ISO 文字列や Date）を JST の "YYYY-MM-DD" にする。
// `iso.slice(0, 10)` は UTC の日付になり、JST の 0〜9 時が前日にずれる。
export const jstDateOf = (at: string | Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(
    new Date(at),
  );

// "YYYY-MM-DD" の曜日番号(0=日〜6=土)。カレンダー日付なので UTC 基準で tz 非依存に算出。
export const weekdayOf = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

// "2026-08-16" を N 日ずらす。カレンダー日付なので UTC 基準で tz 非依存に算出する
// （weekdayOf / shiftMonth と同じ流儀）。Date.UTC が月末・年末の繰り上がりを処理する。
export const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(
    t.getUTCDate(),
  ).padStart(2, "0")}`;
};

// `from` から見て weekday(0=日〜6=土) に当たる直近の日を返す（from 当日を含む）。
// 記録カードを別クラスへ複製するとき、コピー先クラスの曜日に日付を合わせるのに使う
// （木曜の記録を金曜クラスへ → 同じ週の金曜）。同曜日のクラス（水曜午前→水曜午後）なら
// 差が 0 になり元と同じ日付を返す。これは意図した挙動。
export const nextWeekdayOnOrAfter = (from: string, weekday: number) =>
  addDays(from, (weekday - weekdayOf(from) + 7) % 7);

// "2026-07-22" → "7月22日（水）"
export const formatDateWithWeekday = (date: string) => {
  const [, m, d] = date.split("-").map(Number);
  return `${m}月${d}日（${WEEKDAY_LABELS[weekdayOf(date)]}）`;
};

// "2026-01-31" を N ヶ月ずらす。移動先の月に同じ日が無ければ月末に丸める（1/31 + 1 → 2/28）。
// 見積書の有効期限（発行日から1か月）などに使う。UTC 基準で tz 非依存。
export const addMonthsClamped = (date: string, months: number) => {
  const [y, m, d] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  const t = new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(
    t.getUTCDate(),
  ).padStart(2, "0")}`;
};

// "2026-02-10" → その月の末日 "2026-02-28"。請求書のお支払期限（翌月末）に使う。
export const endOfMonth = (date: string) => {
  const [y, m] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m, 0));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(
    t.getUTCDate(),
  ).padStart(2, "0")}`;
};
