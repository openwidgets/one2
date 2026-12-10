"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useWorkspace } from "@/components/workspace/workspace-context";

type Enquiry = { id: string; buyer_name: string; buyer_contact: string; message: string; status: "new" | "contacted" | "closed"; seller_note: string; created_at: string; updated_at: string; storefront_slug: string };

export default function EnquiryDetailPage() {
  const params = useParams<{ id: string }>();
  const { organizationId, loading: workspaceLoading, apiUrl, role } = useWorkspace();
  const [item, setItem] = useState<Enquiry | null>(null);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<Enquiry["status"]>("new");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = ["owner", "admin", "manager"].includes(role);

  const load = useCallback(async () => {
    if (!organizationId) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(apiUrl(`/api/enquiries/inbox/${encodeURIComponent(params.id)}`), { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load enquiry.");
      setItem(payload.enquiry); setNote(payload.enquiry.seller_note || ""); setStatus(payload.enquiry.status);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load enquiry."); }
    finally { setLoading(false); }
  }, [organizationId, apiUrl, params.id]);

  useEffect(() => { void load(); }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!organizationId || !canManage) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/enquiries/inbox/${encodeURIComponent(params.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, sellerNote: note, status }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not save enquiry.");
      setItem((current) => current ? { ...current, ...payload.enquiry } : current);
      setNotice("Internal note and enquiry status saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save enquiry."); }
    finally { setBusy(false); }
  }

  if (workspaceLoading || loading) return <main className="mx-auto max-w-3xl px-6 py-12 text-sm text-zinc-500">Loading enquiry…</main>;
  if (!item) return <main className="mx-auto max-w-3xl px-6 py-12"><p role="alert" className="text-sm text-red-700">{error || "Enquiry not found."}</p><Link href="/enquiries" className="mt-4 inline-block underline">Back to inbox</Link></main>;

  return <main className="mx-auto max-w-3xl px-6 py-10">
    <Link href="/enquiries" className="text-sm underline">← Back to buyer enquiries</Link>
    <div className="mt-6 flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-zinc-500">Buyer enquiry · /s/{item.storefront_slug}</p><h1 className="mt-1 text-2xl font-semibold">{item.buyer_name}</h1><p className="mt-2 text-sm text-zinc-500">{new Date(item.created_at).toLocaleString("en-IN")}</p></div><span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs capitalize dark:bg-zinc-800">{item.status}</span></div>
    <section className="mt-6 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Buyer message</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-6">{item.message}</p><div className="mt-5 flex flex-wrap gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">{item.buyer_contact.includes("@") ? <a href={`mailto:${item.buyer_contact}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Email buyer</a> : <a href={`tel:${item.buyer_contact.replace(/[^+\d]/g, "")}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Call buyer</a>}<span className="self-center text-sm text-zinc-500">{item.buyer_contact}</span></div></section>
    <section className="mt-6 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Seller follow-up</h2><p className="mt-1 text-xs text-zinc-500">Internal workspace note only. This is not sent to the buyer.</p>{error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}{notice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
      {canManage ? <form onSubmit={save} className="mt-4 grid gap-4"><label className="grid gap-1.5 text-sm">Enquiry status<select value={status} onChange={(e) => setStatus(e.target.value as Enquiry["status"])} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select></label><label className="grid gap-1.5 text-sm">Private seller note<textarea rows={5} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Record call outcome, quotation, next follow-up date…" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label><button disabled={busy} className="w-fit rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Saving…" : "Save follow-up"}</button></form> : <p className="mt-3 text-sm text-zinc-500">Your workspace role is read-only. Ask an owner, admin or manager to update this enquiry.</p>}
    </section>
  </main>;
}
