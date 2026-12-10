"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/workspace-context";

type Enquiry = { id: string; buyer_name: string; buyer_contact: string; message: string; status: "new" | "contacted" | "closed"; created_at: string; storefront_slug: string };

export default function EnquiriesPage() {
  const { organizationId, workspaces, role, loading: workspaceLoading, apiUrl } = useWorkspace();
  const [items, setItems] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | Enquiry["status"]>("all");
  const [search, setSearch] = useState("");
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

  async function updateStatus(item: Enquiry, status: Enquiry["status"]) {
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

  return <main className="mx-auto max-w-5xl px-6 py-10">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-zinc-500">Seller workspace · {workspaces.find((w) => w.id === organizationId)?.name}</p><h1 className="mt-1 text-2xl font-semibold">Buyer enquiries</h1><p className="mt-2 text-sm text-zinc-500">Messages sent from your public one2 storefront.</p></div><Link href="/dashboard" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Dashboard</Link></div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
    {!canManage && <p className="mb-4 text-sm text-zinc-500">You can view enquiries. Only an owner, admin or manager can change their status.</p>}
    <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_180px]"><label className="grid gap-1 text-sm">Search enquiries<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buyer, contact, message or storefront" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label><label className="grid gap-1 text-sm">Status<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select></label></div>
    <p className="mb-3 text-xs text-zinc-500">Showing {visible.length} of {items.length} enquiries</p>
    {visible.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center text-sm text-zinc-500">{items.length ? "No enquiries match these filters." : "No enquiries yet. Share your published storefront to start receiving buyer messages."}</div> :
      <div className="grid gap-3">{visible.map((item) => <article key={item.id} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{item.buyer_name}</h2><p className="mt-1 text-sm text-zinc-500">{item.buyer_contact}</p></div><span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs capitalize dark:bg-zinc-800">{item.status}</span></div>
        <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm">{item.message}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800"><span>{new Date(item.created_at).toLocaleString("en-IN")} · /s/{item.storefront_slug}</span>
          <div className="flex flex-wrap gap-2"><Link href={`/enquiries/${encodeURIComponent(item.id)}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700">Open enquiry</Link>{canManage && (["new","contacted","closed"] as const).filter((status) => status !== item.status).map((status) => <button key={status} disabled={busyId === item.id} onClick={() => void updateStatus(item, status)} className="rounded-lg border border-zinc-300 px-3 py-2 capitalize disabled:opacity-50 dark:border-zinc-700">Mark {status}</button>)}</div>
        </div>
      </article>)}</div>}
  </main>;
}
