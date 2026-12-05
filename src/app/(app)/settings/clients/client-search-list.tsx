"use client";

import { useState } from "react";
import Link from "next/link";
import { inputClass } from "@/components/v2/form";
import { cardClass } from "@/components/v2/styles";

export type ClientRow = {
  id: string;
  name: string;
  honorific: string;
  contactPerson: string | null;
  address: string | null;
};

export function ClientSearchList({ clients }: { clients: ClientRow[] }) {
  const [query, setQuery] = useState("");

  const q = query.trim();
  const filtered = q
    ? clients.filter(
        (c) => c.name.includes(q) || (c.contactPerson ?? "").includes(q),
      )
    : clients;

  return (
    <div className="flex flex-col gap-4">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="名称・担当者名で検索"
        aria-label="取引先を検索"
        className={inputClass}
      />

      <p className="text-[14px] text-sub tabular-nums">{filtered.length}件</p>

      {filtered.length > 0 ? (
        <div className={cardClass}>
          {filtered.map((c, i) => {
            const sub = [c.contactPerson, c.address].filter(Boolean).join(" ・ ");
            return (
              <Link
                key={c.id}
                href={`/settings/clients/${c.id}`}
                className={`flex min-h-[64px] items-center justify-between gap-4 px-4 py-2 transition hover:bg-white/[0.04] md:px-5 ${
                  i > 0 ? "border-t border-line" : ""
                }`}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[17px] font-bold text-fg">
                    {c.name}
                    <span className="font-normal text-sub"> {c.honorific}</span>
                  </span>
                  {sub && (
                    <span className="truncate text-[14px] text-sub">{sub}</span>
                  )}
                </div>
                <span aria-hidden className="shrink-0 text-sub">
                  ›
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="rounded-20 border border-dashed border-line px-4 py-10 text-center text-[17px] text-sub">
          {clients.length === 0
            ? "まだ取引先が登録されていません。「取引先を追加」から登録してください。"
            : "該当する取引先がありません。"}
        </p>
      )}
    </div>
  );
}
