"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";

type CatalogItem = { id: string; name: string; description: string; item_type: "product" | "service"; price_paise: number };
type Props = { slug: string; items: CatalogItem[] };
type Receipt = { id: string; subtotalPaise: number; currencyCode: string; paymentStatus: string; trackingToken: string };

const money = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });

export function StorefrontOrderForm({ slug, items }: Props) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const selected = useMemo(() => items.filter((item) => (quantities[item.id] || 0) > 0), [items, quantities]);
  const total = selected.reduce((sum, item) => sum + item.price_paise * quantities[item.id], 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!selected.length) { setError("Choose at least one item."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name, contact, items: selected.map((item) => ({ itemId: item.id, quantity: quantities[item.id] })) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not submit order.");
      setReceipt(payload.order);
      setQuantities({});
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not submit order."); }
    finally { setBusy(false); }
  }

  if (receipt) return <section className="mt-10 rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800" aria-live="polite">
    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Order request received</p>
    <h2 className="mt-2 text-xl font-semibold">Thank you, {name}.</h2>
    <p className="mt-2 text-sm text-zinc-500">Reference: <span className="font-mono">{receipt.id}</span></p>
    <p className="mt-2 text-lg font-semibold">{money(receipt.subtotalPaise)}</p>
    <p className="mt-2 text-sm text-zinc-500">Payment status: unpaid. No money has been collected. The seller will contact you to confirm availability and payment.</p>
    <Link href={`/track-order/${encodeURIComponent(receipt.id)}#${receipt.trackingToken}`} className="mt-4 inline-flex rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-zinc-900">Save private tracking link</Link>
    <p className="mt-2 text-xs text-zinc-500">Keep this private link safe. Anyone with it can view this order’s status.</p>
    <button onClick={() => setReceipt(null)} className="mt-5 rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700">Place another order</button>
  </section>;

  return <section className="mt-10 border-t border-zinc-200 pt-8 dark:border-zinc-800">
    <h2 className="text-xl font-semibold">Request an order</h2>
    <p className="mt-1 text-sm text-zinc-500">Choose products or services and send an order request to this seller. Prices are confirmed again when submitted.</p>
    <form onSubmit={submit} className="mt-5 grid gap-5">
      <div className="grid gap-3">{items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><div className="min-w-0"><p className="font-medium">{item.name}</p><p className="text-sm text-zinc-500">{money(item.price_paise)} · {item.item_type}</p></div><label className="flex items-center gap-2 text-sm">Qty <input aria-label={`Quantity for ${item.name}`} type="number" min="0" max="99" disabled={busy} value={quantities[item.id] || 0} onChange={(e) => setQuantities((current) => ({ ...current, [item.id]: Math.max(0, Math.min(99, Number(e.target.value) || 0)) }))} className="w-20 rounded-lg border border-zinc-300 bg-transparent px-2 py-1.5 dark:border-zinc-700"/></label></div>)}</div>
      {items.length === 0 && <p className="text-sm text-zinc-500">There are no active listings to order.</p>}
      <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm">Your name<input required minLength={2} maxLength={100} disabled={busy} value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label><label className="grid gap-1 text-sm">Phone or email<input required minLength={5} maxLength={160} disabled={busy} value={contact} onChange={(e) => setContact(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800"><div><p className="text-xs text-zinc-500">Order subtotal (estimate)</p><p className="text-xl font-semibold">{money(total)}</p></div><button disabled={busy || !selected.length} className="rounded-lg bg-zinc-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Submitting…" : "Send order request"}</button></div>
    </form>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
    <p className="mt-4 text-xs text-zinc-500">Submitting creates an order request only. It does not reserve stock, charge your UPI account, or confirm payment.</p>
  </section>;
}
