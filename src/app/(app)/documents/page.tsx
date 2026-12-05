import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateJa } from "@/lib/format";
import { BRANDS, BRAND_IDS, isBrandId } from "@/lib/documents/brands";
import {
  DOC_STATUSES,
  DOC_STATUS_LABELS,
  DOC_TYPES,
  DOC_TYPE_LABELS,
  docRefLabel,
  isDocStatus,
  isDocType,
} from "@/lib/documents/doc-types";
import { Yen } from "@/components/yen";
import {
  sectionTitleClass,
  skyButtonClass,
  tricolorSmClass,
  v2CanvasClass,
} from "@/components/v2/styles";

// 書類一覧（REQUIREMENTS_phase3 §6）。絞り込みはクエリパラメータで持ち、タブは素の <Link>。
// クライアント JS を持たない（絞り込みの状態が URL に残るので、取引先の詳細から直接飛べる）。

type Filters = {
  type?: string;
  brand?: string;
  status?: string;
  client?: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 今の絞り込みから1つだけ差し替えた URL を作る（undefined でその条件を外す） */
function hrefWith(current: Filters, key: keyof Filters, value: string | undefined) {
  const params = new URLSearchParams();
  const next = { ...current, [key]: value };
  for (const k of ["type", "brand", "status", "client"] as const) {
    const v = next[k];
    if (v) params.set(k, v);
  }
  const qs = params.toString();
  return qs ? `/documents?${qs}` : "/documents";
}

// 選択中を塗りつぶさない: 塗り（bg-sky-fill）は「新しく作る」など押すと何かが起きるボタンの色なので、
// 絞り込みにも使うと「押すと書類が作られる」ように見えた（先生の指摘・チケット38）。
// 選択中は枠と ✓ で示す。枠は全タブが持ち、色だけ替える（選択時だけ足すと 1px ずれる）。
const tabBase =
  "flex min-h-[44px] flex-none items-center justify-center gap-1 rounded-12 border px-4 text-[15px] font-bold transition active:scale-95";
const tabIdleClass = `${tabBase} border-line text-sub`;
const tabActiveClass = `${tabBase} border-accent bg-white/[0.06] text-fg`;

function FilterTabs({
  label,
  current,
  filterKey,
  options,
}: {
  label: string;
  current: Filters;
  filterKey: keyof Filters;
  options: readonly { value: string; label: string }[];
}) {
  const selected = current[filterKey];
  const all = [{ value: undefined, label: "すべて" }, ...options];
  return (
    // 段の名前（種類・ブランド・状態）を画面に出す。モバイルは名前の下にタブ、PC は横並び
    <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
      <p className="text-[14px] font-bold text-sub md:w-[72px] md:flex-none">{label}</p>
      <nav aria-label={`${label}で絞り込み`} className="flex flex-wrap gap-2">
        {all.map((o) => {
          const active = selected === o.value;
          return (
            <Link
              key={o.value ?? "all"}
              href={hrefWith(current, filterKey, o.value)}
              aria-current={active ? "page" : undefined}
              className={active ? tabActiveClass : tabIdleClass}
            >
              {active && (
                <span aria-hidden className="text-accent">
                  ✓
                </span>
              )}
              {o.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const raw = await searchParams;
  // 不正な値は「絞り込みなし」として扱う（URL を手で書き換えても 500 にしない）
  const filters: Filters = {
    type: isDocType(raw.type) ? raw.type : undefined,
    brand: isBrandId(raw.brand) ? raw.brand : undefined,
    status: isDocStatus(raw.status) ? raw.status : undefined,
    client: raw.client && UUID_RE.test(raw.client) ? raw.client : undefined,
  };

  const supabase = await createClient();
  let query = supabase
    .from("documents")
    .select(
      "id, doc_type, brand, status, doc_number, recipient_name, recipient_honorific, subject, total_amount, issue_date, source:source_document_id(doc_type, doc_number)",
    )
    .order("issue_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (filters.type) query = query.eq("doc_type", filters.type);
  if (filters.brand) query = query.eq("brand", filters.brand);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.client) query = query.eq("client_id", filters.client);

  const [{ data: documents, error }, { data: client }] = await Promise.all([
    query,
    filters.client
      ? supabase.from("clients").select("id, name").eq("id", filters.client).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const rows = documents ?? [];
  const hasFilter = Object.values(filters).some(Boolean);

  return (
    <div className={v2CanvasClass}>
      <div className="mx-auto max-w-[680px]">
        <div className="mb-6 flex items-center gap-3">
          <h1 className="text-[23px] font-black tracking-[.02em]">書類</h1>
          <div className={tricolorSmClass} aria-hidden />
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          <Link href="/documents/new" className={skyButtonClass}>
            ＋ 新しく作る
          </Link>
          <Link
            href="/settings/clients"
            className="flex min-h-[44px] items-center justify-center rounded-16 border border-line px-5 text-[17px] font-bold text-fg transition active:scale-95"
          >
            取引先
          </Link>
        </div>

        <h2 className={sectionTitleClass}>書類の一覧</h2>

        <section
          aria-label="絞り込み"
          className="mb-4 flex flex-col gap-4 rounded-20 border border-line p-4"
        >
          <p className="text-[15px] font-bold text-fg-body">絞り込み（表示する書類を選ぶ）</p>
          <FilterTabs
            label="種類"
            current={filters}
            filterKey="type"
            options={DOC_TYPES.map((t) => ({ value: t, label: DOC_TYPE_LABELS[t] }))}
          />
          <FilterTabs
            label="ブランド"
            current={filters}
            filterKey="brand"
            options={BRAND_IDS.map((b) => ({ value: b, label: BRANDS[b].shortName }))}
          />
          <FilterTabs
            label="状態"
            current={filters}
            filterKey="status"
            options={DOC_STATUSES.map((s) => ({ value: s, label: DOC_STATUS_LABELS[s] }))}
          />
          {filters.client && (
            <div className="flex flex-wrap items-center gap-3 text-[15px] text-fg-body">
              <span>
                取引先: <span className="font-bold text-fg">{client?.name ?? "（見つかりません）"}</span>
              </span>
              <Link
                href={hrefWith(filters, "client", undefined)}
                className="inline-flex min-h-[44px] items-center font-bold text-accent"
              >
                ✕ 解除
              </Link>
            </div>
          )}
        </section>

        {/* 0件で絞り込みもないときは下の空状態の文言だけで足りる */}
        {!error && (hasFilter || rows.length > 0) && (
          <p className="mb-4 text-[15px] tabular-nums text-fg-body">
            {hasFilter ? `条件に合う書類 ${rows.length}件` : `全部で ${rows.length}件`}
            {hasFilter && (
              <Link
                href="/documents"
                className="ml-3 inline-flex min-h-[44px] items-center font-bold text-accent"
              >
                絞り込みをやめる
              </Link>
            )}
          </p>
        )}

        {error ? (
          <p className="rounded-12 border border-off-line bg-off-surface px-4 py-3 text-[17px] text-off">
            書類を読み込めませんでした。時間をおいて開き直してください。
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-20 border border-dashed border-line px-4 py-10 text-center text-[17px] text-sub">
            {hasFilter
              ? "条件に合う書類はありません。"
              : "まだ書類がありません。「新しく作る」から作成してください。"}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rows.map((d) => {
              const typeLabel = isDocType(d.doc_type) ? DOC_TYPE_LABELS[d.doc_type] : d.doc_type;
              const brandLabel = isBrandId(d.brand) ? BRANDS[d.brand].shortName : d.brand;
              return (
                <li key={d.id}>
                  <Link
                    href={`/documents/${d.id}`}
                    className="block rounded-20 border border-line bg-card px-4 py-4 shadow-elev-2 transition active:scale-[.99]"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[14px]">
                      <span className="rounded-pill border border-line px-3 py-0.5 font-bold text-fg">
                        {typeLabel}
                      </span>
                      <span className="text-sub">{brandLabel}</span>
                      {d.status === "draft" ? (
                        <span className="rounded-pill border border-dashed border-line px-3 py-0.5 font-bold text-sub">
                          下書き
                        </span>
                      ) : (
                        <span className="font-bold tabular-nums text-fg-body">{d.doc_number}</span>
                      )}
                      {d.status === "void" && (
                        <span className="rounded-pill border border-off-line bg-off-surface px-3 py-0.5 font-bold text-off">
                          取消
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[19px] font-black text-fg">
                          {d.recipient_name ? (
                            <>
                              {d.recipient_name}
                              {d.recipient_honorific && (
                                <span className="ml-1 text-[15px] font-bold text-sub">
                                  {d.recipient_honorific}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-sub">（宛名未入力）</span>
                          )}
                        </p>
                        <p className="truncate text-[15px] text-fg-body">
                          {d.subject ?? <span className="text-sub">件名なし</span>}
                        </p>
                        {/* 行全体が詳細へのリンクなので、変換元は文字だけ（リンクの入れ子を作らない）。
                            変換元・変換先へのリンクは詳細画面にある */}
                        {d.source && (
                          <p className="truncate text-[14px] tabular-nums text-sub">
                            {docRefLabel(d.source)}
                            {d.source.doc_type === d.doc_type ? " の複製" : " から作成"}
                          </p>
                        )}
                      </div>
                      <div className="flex-none text-right">
                        <p className="text-[19px] font-black text-fg">
                          <Yen amount={d.total_amount} />
                        </p>
                        <p className="text-[14px] tabular-nums text-sub">
                          {formatDateJa(d.issue_date)}
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
