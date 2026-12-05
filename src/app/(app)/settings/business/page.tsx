import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { tricolorSmClass, v2CanvasClass } from "@/components/v2/styles";
import { errorBandClass } from "@/components/v2/form";
import { BusinessForm } from "./business-form";

export default async function BusinessSettingsPage() {
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("business_settings")
    .select(
      "owner_name, postal_code, address, phone, email, bank_name, bank_branch, bank_account_type, bank_account_number, bank_account_holder, invoice_registration_number",
    )
    .eq("id", 1)
    .maybeSingle();

  return (
    <div className={`${v2CanvasClass} flex max-w-[560px] flex-col gap-6`}>
      <Link
        href="/settings"
        className="inline-flex min-h-[44px] items-center text-[15px] text-sub"
      >
        ‹ 設定
      </Link>

      <div className="flex items-center gap-3">
        <h1 className="text-[23px] font-black tracking-[.02em]">事業者情報</h1>
        <div className={`${tricolorSmClass} flex-none`} aria-hidden />
      </div>

      <p className="text-[17px] text-fg-body">
        見積書・請求書・領収書の発行者欄に載る情報です。ここを変えても、発行済みの書類は変わりません。
      </p>

      {/* 行は 31 のマイグレーションで投入済み。無いのは DB 側の事故なので、空のフォームで新規作成はしない */}
      {settings ? (
        <BusinessForm defaultValues={settings} />
      ) : (
        <p className={errorBandClass}>
          事業者情報が読み込めませんでした。時間をおいて開き直してください。
        </p>
      )}
    </div>
  );
}
