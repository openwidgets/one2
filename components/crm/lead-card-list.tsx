"use client";

import Link from "next/link";
import type { LeadRecord, LeadStatus } from "./types";

type Props = {
  items: LeadRecord[];
  canManage: boolean;
  busyId: string;
  onStatusChange: (item: LeadRecord, status: LeadStatus) => void;
};

const STATUSES: LeadStatus[] = ["new", "contacted", "closed"];

export function LeadCardList({ items, canManage, busyId, onStatusChange }: Props) {
  if (!items.length) {
    return <div className="rounded-xl border border-dashed p-10 text-center text-sm text-zinc-500">No enquiries match this view.</div>;
  }

  return (
    <div className="grid gap-3">
      {items.map((item) => (
        <article key={item.id} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">{item.buyer_name}</h2>
              <p className="mt-1 text-sm text-zinc-500">{item.buyer_contact}</p>
            </div>
            <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs capitalize dark:bg-zinc-800">{item.status}</span>
          </div>
          <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm">{item.message}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
            <span>{new Date(item.created_at).toLocaleString("en-IN")} · /s/{item.storefront_slug}</span>
            <div className="flex flex-wrap gap-2">
              <Link href={`/enquiries/${encodeURIComponent(item.id)}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700">Open lead</Link>
              {canManage && STATUSES.filter((status) => status !== item.status).map((status) => (
                <button key={status} type="button" disabled={busyId === item.id} onClick={() => onStatusChange(item, status)} className="rounded-lg border border-zinc-300 px-3 py-2 capitalize disabled:opacity-50 dark:border-zinc-700">
                  Mark {status}
                </button>
              ))}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
