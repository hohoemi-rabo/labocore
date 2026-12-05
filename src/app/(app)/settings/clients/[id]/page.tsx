import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  cardClass,
  sectionTitleClass,
  tricolorSmClass,
  v2CanvasClass,
} from "@/components/v2/styles";

function InfoRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-4 border-t border-line px-5 first:border-t-0">
      <span className="shrink-0 text-[14px] text-sub">{label}</span>
      <span className="min-w-0 break-words text-right text-[17px] text-fg-body tabular-nums">
        {value ? value : "—"}
      </span>
    </div>
  );
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!client) notFound();

  return (
    <div className={`${v2CanvasClass} flex flex-col gap-8`}>
      <div className="flex flex-col gap-4">
        <Link href="/settings/clients" className="inline-flex min-h-[44px] items-center text-[15px] text-sub">
          ‹ 取引先管理
        </Link>
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="truncate text-[23px] font-black tracking-[.02em]">
              {client.name}
            </h1>
            <div className={`${tricolorSmClass} flex-none`} aria-hidden />
          </div>
          {client.is_active && (
            <Link
              href={`/settings/clients/${client.id}/edit`}
              className="flex min-h-[44px] shrink-0 items-center text-[15px] font-bold text-accent transition active:scale-95"
            >
              編集 ›
            </Link>
          )}
        </div>
        {!client.is_active && (
          <p className="rounded-16 border border-off-line bg-off-surface px-4 py-3 text-[17px] text-off">
            この取引先は削除済みです。作成済みの書類の宛名はそのまま残っています。
          </p>
        )}
      </div>

      {/* この取引先あての書類（34）。削除済みの取引先でも過去の書類は見られるようにする */}
      <Link
        href={`/documents?client=${client.id}`}
        className="flex min-h-[56px] items-center justify-between rounded-20 border border-line bg-card px-5 text-[17px] font-bold text-fg shadow-elev-2 transition active:scale-[.99]"
      >
        <span>この取引先の書類</span>
        <span aria-hidden className="text-sub">
          ›
        </span>
      </Link>

      <section className="flex flex-col gap-4">
        <h2 className={sectionTitleClass}>宛名</h2>
        <div className={cardClass}>
          <InfoRow label="名称" value={client.name} />
          <InfoRow label="敬称" value={client.honorific} />
          <InfoRow label="担当者名" value={client.contact_person} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className={sectionTitleClass}>連絡先</h2>
        <div className={cardClass}>
          <InfoRow label="郵便番号" value={client.postal_code} />
          <InfoRow label="住所" value={client.address} />
          <InfoRow label="電話" value={client.phone} />
          <InfoRow label="メール" value={client.email} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className={sectionTitleClass}>メモ</h2>
        <div className={cardClass}>
          <div className="min-h-[52px] px-5 py-4">
            <p className="whitespace-pre-wrap text-[17px] leading-jp text-fg-body">
              {client.note ? client.note : <span className="text-sub">—</span>}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
