import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  skyButtonClass,
  tricolorSmClass,
  v2CanvasClass,
} from "@/components/v2/styles";
import { ClientSearchList, type ClientRow } from "./client-search-list";

export default async function ClientsPage() {
  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("id, name, honorific, contact_person, address")
    .eq("is_active", true)
    .order("name");

  const rows: ClientRow[] = (clients ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    honorific: c.honorific,
    contactPerson: c.contact_person,
    address: c.address,
  }));

  return (
    <div className={`${v2CanvasClass} flex flex-col gap-6`}>
      <Link href="/settings" className="inline-flex min-h-[44px] items-center text-[15px] text-sub">
        ‹ 設定
      </Link>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-[23px] font-black tracking-[.02em]">取引先管理</h1>
          <div className={`${tricolorSmClass} flex-none`} aria-hidden />
        </div>
        <Link href="/settings/clients/new" className={`${skyButtonClass} shrink-0`}>
          取引先を追加
        </Link>
      </div>

      <ClientSearchList clients={rows} />
    </div>
  );
}
