import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tricolorSmClass, v2CanvasClass } from "@/components/v2/styles";
import { ConfirmDialog } from "@/components/v2/confirm-dialog";
import { ClientForm } from "../../client-form";
import { updateClientRecord, deactivateClientRecord } from "../../actions";

export default async function EditClientPage({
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
    .eq("is_active", true)
    .maybeSingle();

  // 削除済みは編集させない（一覧にも宛先候補にも出ないので、直すより登録し直すほうが筋）
  if (!client) notFound();

  return (
    <div className={`${v2CanvasClass} flex max-w-[560px] flex-col gap-6`}>
      <Link
        href={`/settings/clients/${client.id}`}
        className="inline-flex min-h-[44px] items-center text-[15px] text-sub"
      >
        ‹ {client.name}
      </Link>

      <div className="flex items-center gap-3">
        <h1 className="text-[23px] font-black tracking-[.02em]">取引先を編集</h1>
        <div className={`${tricolorSmClass} flex-none`} aria-hidden />
      </div>

      <ClientForm
        action={updateClientRecord}
        submitLabel="保存する"
        defaultValues={{
          id: client.id,
          name: client.name,
          honorific: client.honorific,
          contact_person: client.contact_person,
          postal_code: client.postal_code,
          address: client.address,
          phone: client.phone,
          email: client.email,
          note: client.note,
        }}
      />

      <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6">
        <p className="text-[15px] leading-jp text-sub">
          削除すると一覧と書類の宛先候補から外れます。作成済みの書類の宛名はそのまま残ります。
        </p>
        <ConfirmDialog
          triggerLabel="この取引先を削除する"
          title="削除しますか？"
          message={`「${client.name}」を取引先から外します。作成済みの書類の宛名は変わりません。`}
          confirmLabel="削除する"
          action={deactivateClientRecord}
          hidden={{ id: client.id }}
        />
      </div>
    </div>
  );
}
