import Link from "next/link";
import { tricolorSmClass, v2CanvasClass } from "@/components/v2/styles";
import { ClientForm } from "../client-form";
import { createClientRecord } from "../actions";

export default function NewClientPage() {
  return (
    <div className={`${v2CanvasClass} flex max-w-[560px] flex-col gap-6`}>
      <Link href="/settings/clients" className="inline-flex min-h-[44px] items-center text-[15px] text-sub">
        ‹ 取引先管理
      </Link>

      <div className="flex items-center gap-3">
        <h1 className="text-[23px] font-black tracking-[.02em]">取引先を追加</h1>
        <div className={`${tricolorSmClass} flex-none`} aria-hidden />
      </div>

      <ClientForm action={createClientRecord} submitLabel="追加する" />
    </div>
  );
}
