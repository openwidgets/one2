"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useWorkspace } from "@/components/workspace/workspace-context";

type Item = { id: string; name: string; description: string; item_type: "product" | "service"; price_paise: number; is_active: boolean };

export default function EditCatalogItemPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { organizationId, loading: workspaceLoading, apiUrl } = useWorkspace();
  const [item, setItem] = useState<Item | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [itemType, setItemType] = useState<"product" | "service">("product");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!organizationId) return;
    try {
      const response = await fetch(apiUrl("/api/storefront/items"), { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load catalog.");
      const found = (payload.items as Item[]).find((entry) => entry.id === params.id);
      if (!found) throw new Error("Catalog item not found in this workspace.");
      setItem(found); setName(found.name); setDescription(found.description || "");
      setItemType(found.item_type); setPrice((Number(found.price_paise) / 100).toFixed(2));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load item."); }
  }, [organizationId, apiUrl, params.id]);

  useEffect(() => { void load(); }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rupees = Number(price);
    if (!Number.isFinite(rupees) || rupees < 0 || Math.round(rupees * 100) > Number.MAX_SAFE_INTEGER) {
      setError("Enter a valid non-negative price in rupees."); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/storefront/items/${encodeURIComponent(params.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, name, description, itemType, pricePaise: Math.round(rupees * 100) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not save item.");
      setNotice("Catalog item updated."); setItem(payload.item);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save item."); }
    finally { setBusy(false); }
  }

  if (workspaceLoading || (!item && !error)) return <main className="mx-auto max-w-2xl px-6 py-12 text-sm text-zinc-500">Loading catalog item…</main>;

  return <main className="mx-auto max-w-2xl px-6 py-10">
    <Link href="/storefront/manage" className="text-sm underline">← Back to storefront catalog</Link>
    <h1 className="mt-5 text-2xl font-semibold">Edit catalog item</h1>
    <p className="mt-2 text-sm text-zinc-500">Changes apply only to this organization’s listing.</p>
    {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
    {notice && <p role="status" className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
    {item && <form onSubmit={save} className="mt-6 grid gap-4 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <label className="grid gap-1.5 text-sm">Name<input required minLength={2} maxLength={160} value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label>
      <label className="grid gap-1.5 text-sm">Description<textarea rows={4} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm">Type<select value={itemType} onChange={(e) => setItemType(e.target.value as "product" | "service")} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="product">Product</option><option value="service">Service</option></select></label>
        <label className="grid gap-1.5 text-sm">Price (₹)<input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label>
      </div>
      <button disabled={busy} className="w-fit rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Saving…" : "Save changes"}</button>
    </form>}
  </main>;
}
