"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { LeadCardList } from "@/components/crm/lead-card-list";
import { PipelineKanbanBoard } from "@/components/crm/pipeline-kanban-board";
import type { LeadRecord, LeadStatus } from "@/components/crm/types";

type ViewMode = "list" | "pipeline";

export default function EnquiriesPage() {
  const { organizationId, workspaces, role, loading: workspaceLoading, apiUrl } = useWorkspace();
  const [items, setItems] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LeadStatus>("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>("list");
  const canManage = ["owner", "admin", "manager"].includes(role);

  const load = useCallback(async () => {
    if (!organizationId) { setItems([]); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(apiUrl("/api/enquiries/inbox"), { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load enquiries.");
      setItems(Array.isArray(payload.enquiries) ? payload.enquiries : []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load enquiries."); }
    finally { setLoading(false); }
  }, [organizationId, apiUrl]);

  useEffect(() => { void load(); }, [load]);

  async function updateStatus(item: LeadRecord, status: LeadStatus) {
    setBusyId(item.id); setError("");
    try {
      const response = await fetch("/api/enquiries/inbox", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, id: item.id, status }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not update enquiry.");
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status } : entry));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update enquiry."); }
    finally { setBusyId(""); }
  }

  const visible = useMemo(() => items.filter((item) => {
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    const needle = search.trim().toLowerCase();
    const matchesSearch = !needle || [item.buyer_name, item.buyer_contact, item.message, item.storefront_slug].some((value) => value.toLowerCase().includes(needle));
    return matchesStatus && matchesSearch;
  }), [items, statusFilter, search]);

  if (workspaceLoading || loading) return <main className="mx-auto max-w-5xl px-6 py-12 text-sm text-zinc-500">Loading seller enquiries…</main>;
  if (!organizationId) return <main className="mx-auto max-w-4xl px-6 py-12"><h1 className="text-2xl font-semibold">Seller enquiries</h1><p className="mt-3 text-sm text-zinc-500">Create or join an organization to view seller enquiries.</p><Link className="mt-5 inline-block underline" href="/settings/organization">Organization settings →</Link></main>;

  return <main className="mx-auto max-w-6xl px-6 py-10">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm text-zinc-500">Seller workspace · {workspaces.find((w) => w.id === organizationId)?.name}</p><h1 className="mt-1 text-2xl font-semibold">Buyer enquiries</h1><p className="mt-2 text-sm text-zinc-500">Manage incoming buyer leads and their follow-up status.</p></div>
      <Link href="/dashboard" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Dashboard</Link>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
    {!canManage && <p className="mb-4 text-sm text-zinc-500">You can view leads. Only an owner, admin or manager can change their status.</p>}
    <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
      <label className="grid gap-1 text-sm">Search leads<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buyer, contact, message or storefront" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label>
      <label className="grid gap-1 text-sm">Status filter<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select></label>
      <div className="flex items-end gap-1" role="group" aria-label="Lead view">
        <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={`rounded-lg border px-3 py-2 text-sm ${view === "list" ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-zinc-300 dark:border-zinc-700"}`}>List</button>
        <button type="button" aria-pressed={view === "pipeline"} onClick={() => setView("pipeline")} className={`rounded-lg border px-3 py-2 text-sm ${view === "pipeline" ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-zinc-300 dark:border-zinc-700"}`}>Pipeline</button>
      </div>
    </div>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500"><span>Showing {visible.length} of {items.length} leads</span><button type="button" onClick={() => void load()} className="rounded-lg border border-zinc-300 px-3 py-1.5 dark:border-zinc-700">Refresh</button></div>
    {view === "list"
      ? <LeadCardList items={visible} canManage={canManage} busyId={busyId} onStatusChange={updateStatus}/>
      : <PipelineKanbanBoard items={visible} canManage={canManage} busyId={busyId} onStatusChange={updateStatus}/>}
  </main>;
}
