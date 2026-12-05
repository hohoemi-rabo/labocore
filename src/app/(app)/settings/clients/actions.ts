"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  nullIfEmpty,
  optionalEmail,
  optionalPhone,
  optionalPostalCode,
  optionalText,
  toFieldErrors,
} from "@/lib/form";
import { HONORIFICS } from "@/lib/documents/honorifics";

const clientSchema = z.object({
  name: z.string().trim().min(1, "名称を入力してください"),
  honorific: z.enum(HONORIFICS, { error: "敬称を選んでください" }),
  contact_person: optionalText,
  postal_code: optionalPostalCode,
  address: optionalText,
  phone: optionalPhone,
  email: optionalEmail,
  note: optionalText,
});

export type ClientFormState = {
  fieldErrors?: Record<string, string>;
  formError?: string;
};

const FIELDS = [
  "name",
  "honorific",
  "contact_person",
  "postal_code",
  "address",
  "phone",
  "email",
  "note",
] as const;

function parseForm(formData: FormData) {
  return clientSchema.safeParse(
    Object.fromEntries(
      FIELDS.map((key) => [key, String(formData.get(key) ?? "")]),
    ),
  );
}

function toPayload(d: z.infer<typeof clientSchema>) {
  return {
    name: d.name,
    honorific: d.honorific,
    contact_person: nullIfEmpty(d.contact_person),
    postal_code: nullIfEmpty(d.postal_code),
    address: nullIfEmpty(d.address),
    phone: nullIfEmpty(d.phone),
    email: nullIfEmpty(d.email),
    note: nullIfEmpty(d.note),
  };
}

// 取引先は書類の宛先候補として /documents 配下（34〜）にも出る。
// 発行済み書類の宛名はスナップショットなので、ここを変えても書類の中身は変わらない。
function revalidateClients() {
  revalidatePath("/settings/clients", "layout");
  revalidatePath("/documents", "layout");
}

export async function createClientRecord(
  _prevState: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  const parsed = parseForm(formData);
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("clients").insert(toPayload(parsed.data));
  if (error) {
    return { formError: "保存に失敗しました。時間をおいて再度お試しください。" };
  }

  revalidateClients();
  redirect("/settings/clients");
}

export async function updateClientRecord(
  _prevState: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  const id = String(formData.get("id") ?? "");
  if (!id) {
    return { formError: "対象の取引先が特定できませんでした。" };
  }

  const parsed = parseForm(formData);
  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .update(toPayload(parsed.data))
    .eq("id", id)
    .select("id");
  if (error) {
    return { formError: "保存に失敗しました。時間をおいて再度お試しください。" };
  }
  // 行が無い・RLS で弾かれたときはエラーにならず 0 行で返る。黙って成功扱いにしない。
  if (!data || data.length === 0) {
    return { formError: "対象の取引先が見つかりませんでした。" };
  }

  revalidateClients();
  redirect(`/settings/clients/${id}`);
}

// 削除 = 論理削除。作成済みの書類は宛名を自前で持っている（スナップショット）ので残る。
export async function deactivateClientRecord(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("clients").update({ is_active: false }).eq("id", id);

  revalidateClients();
  redirect("/settings/clients");
}
