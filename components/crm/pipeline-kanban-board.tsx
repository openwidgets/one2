"use client";

import Link from "next/link";
import type { LeadRecord, LeadStatus } from "./types";

type Props = {
  items: LeadRecord[];
  canManage: boolean;
  busyId: string;
  onStatusChange: (item: LeadRecord, status: LeadStatus) => void;
};

const COLUMNS: { status: LeadStatus; title: string; next?: LeadStatus; action?: string }[] = [
  { status: "new", title: "New", next: "contacted", action: "Mark contacted" },
  { status: "contacted", title: "Contacted", next: "closed", action: "Close lead" },
  { status: "closed", title: "Closed" },
];

export function PipelineKanbanBoard({ items, canManage, busyId, onStatusChange }: Props) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-3">
      {COLUMNS.map((column) => {
        const leads = items.filter((item) => item.status === column.status);
        return (
          <section key={column.status} aria-label={`${column.title} leads`} className="min-w-0 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/60">
            <header className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">{column.title}</h2>
              <span className="rounded-full bg-white px-2 py-1 text-xs text-zinc-500 dark:bg-zinc-800">{leads.length}</span>
            </header>
            <div className="grid gap-2">
              {leads.length === 0 ? <p className="rounded-lg border border-dashed border-zinc-200 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700">No leads here.</p> : leads.map((item) => (
                <article key={item.id} className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-950">
                  <h3 className="text-sm font-semibold">{item.buyer_name}</h3>
                  <p className="mt-1 break-words text-xs text-zinc-500">{item.buyer_contact}</p>
                  <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs leading-5">{item.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href={`/enquiries/${encodeURIComponent(item.id)}`} className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs dark:border-zinc-700">Details</Link>
                    {canManage && column.next && <button type="button" disabled={busyId === item.id} onClick={() => onStatusChange(item, column.next!)} className="rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{column.action}</button>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
