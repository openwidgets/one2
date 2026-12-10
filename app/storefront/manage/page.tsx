"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/workspace-context";

type Storefront = {
  slug: string;
  display_name: string;
  description: string;
  city: string;
  public_contact: string | null;
  is_published: boolean;
};
type CatalogItem = {
  id: string;
  name: string;
  description: string;
  item_type: "product" | "service";
  price_paise: number;
  currency_code: string;
  is_active: boolean;
};
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
const rupees = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);

export default function StorefrontManagePage() {
  const { organizationId, workspaces, role, loading: workspaceLoading, apiUrl } = useWorkspace();
  const workspace = workspaces.find((item) => item.id === organizationId);
  const canManage = ["owner", "admin", "manager"].includes(role);
  const [storefront, setStorefront] = useState<Storefront | null>(null);
  const [slug, setSlug] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [publicContact, setPublicContact] = useState("");
  const [published, setPublished] = useState(false);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemType, setItemType] = useState<"product" | "service">("product");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!organizationId) return;
    setError("");
    try {
      const [profileResponse, itemsResponse] = await Promise.all([
        fetch(apiUrl("/api/storefront"), { cache: "no-store" }),
        fetch(apiUrl("/api/storefront/items"), { cache: "no-store" }),
      ]);
      const [profilePayload, itemsPayload] = await Promise.all([profileResponse.json(), itemsResponse.json()]);
      if (!profileResponse.ok) throw new Error(profilePayload.error || "Could not load storefront.");
      if (!itemsResponse.ok) throw new Error(itemsPayload.error || "Could not load catalog.");
      const profile = profilePayload.storefront as Storefront | null;
      setStorefront(profile);
      setSlug(profile?.slug || slugify(workspace?.name || ""));
      setDisplayName(profile?.display_name || workspace?.name || "");
      setDescription(profile?.description || "");
      setCity(profile?.city || "");
      setPublicContact(profile?.public_contact || "");
      setPublished(Boolean(profile?.is_published));
      setItems(Array.isArray(itemsPayload.items) ? itemsPayload.items : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load storefront.");
    }
  }, [organizationId, apiUrl, workspace?.name]);

  useEffect(() => { void load(); }, [load]);

  async function saveStorefront(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/storefront", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, slug, displayName, description, city, publicContact, isPublished: published }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not save storefront.");
      setStorefront({ ...payload.storefront, description, city, public_contact: publicContact || null });
      setNotice(published ? "Storefront saved and published." : "Storefront details saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save storefront.");
    } finally { setBusy(false); }
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organizationId) return;
    const rupeeValue = Number(itemPrice);
    if (!Number.isFinite(rupeeValue) || rupeeValue < 0 || Math.round(rupeeValue * 100) > Number.MAX_SAFE_INTEGER) {
      setError("Enter a valid non-negative price in rupees."); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/storefront/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, name: itemName, description: itemDescription, pricePaise: Math.round(rupeeValue * 100), itemType }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not add item.");
      setItemName(""); setItemDescription(""); setItemPrice("");
      setNotice("Catalog item added."); await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add item.");
    } finally { setBusy(false); }
  }

  async function setItemActive(item: CatalogItem, isActive: boolean) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/storefront/items/${encodeURIComponent(item.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId, isActive }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not update item.");
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, is_active: isActive } : entry));
      setNotice(isActive ? "Item made active." : "Item hidden from your public catalog.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update item.");
    } finally { setBusy(false); }
  }

  if (workspaceLoading) return <main className="mx-auto max-w-4xl px-6 py-12 text-sm text-zinc-500">Loading workspace…</main>;
  if (!organizationId) return <main className="mx-auto max-w-4xl px-6 py-12"><h1 className="text-2xl font-semibold">Seller storefront</h1><p className="mt-3 text-sm text-zinc-500">Create an organization first, then return here to publish your storefront.</p><Link className="mt-5 inline-block underline" href="/settings/organization">Organization settings →</Link></main>;

  return <main className="mx-auto max-w-4xl px-6 py-10">
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-zinc-500">Seller tools · {workspace?.name}</p><h1 className="mt-1 text-2xl font-semibold">Storefront & catalog</h1><p className="mt-2 text-sm text-zinc-500">Manage your public seller profile and the products or services buyers can discover.</p></div><Link href="/dashboard" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Dashboard</Link></div>
    {!canManage && <p className="mb-5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Your workspace role is read-only for seller settings. Ask an owner, admin or manager to make changes.</p>}
    {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
    {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
    <section className="mb-8 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold">Public storefront profile</h2><p className="mt-1 text-xs text-zinc-500">Your public URL will be one2.app/s/your-slug.</p></div>{storefront?.is_published && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Published</span>}</div>
      <form onSubmit={saveStorefront} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm">Store name<input required minLength={2} maxLength={120} disabled={!canManage} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label><label className="grid gap-1.5 text-sm">Store URL slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={48} disabled={!canManage} value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label></div>
        <label className="grid gap-1.5 text-sm">Description<textarea rows={3} maxLength={2000} disabled={!canManage} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm">City<input maxLength={120} disabled={!canManage} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Hosur" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label><label className="grid gap-1.5 text-sm">Public contact (optional)<input maxLength={80} disabled={!canManage} value={publicContact} onChange={(e) => setPublicContact(e.target.value)} placeholder="Business phone or email" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!canManage} checked={published} onChange={(e) => setPublished(e.target.checked)}/> Publish this storefront so buyers can discover it</label>
        {canManage && <button disabled={busy} className="w-fit rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Saving…" : "Save storefront"}</button>}
        {storefront?.slug && <p className="text-xs text-zinc-500">Store URL: <a className="underline" href={`/s/${storefront.slug}`} target="_blank" rel="noreferrer">one2.app/s/{storefront.slug}</a></p>}
      </form>
    </section>
    <section className="mb-8 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="font-semibold">Add a catalog item</h2><p className="mt-1 text-xs text-zinc-500">Prices are entered in rupees and stored as integer paise.</p>
      <form onSubmit={addItem} className="mt-4 grid gap-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_150px_130px]"><label className="grid gap-1 text-sm">Name<input required minLength={2} maxLength={160} disabled={!canManage} value={itemName} onChange={(e) => setItemName(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label><label className="grid gap-1 text-sm">Type<select disabled={!canManage} value={itemType} onChange={(e) => setItemType(e.target.value as "product"|"service")} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="product">Product</option><option value="service">Service</option></select></label><label className="grid gap-1 text-sm">Price (₹)<input required type="number" min="0" step="0.01" disabled={!canManage} value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label></div>
        <label className="grid gap-1 text-sm">Description<textarea rows={2} maxLength={2000} disabled={!canManage} value={itemDescription} onChange={(e) => setItemDescription(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"/></label>
        {canManage && <button disabled={busy} className="w-fit rounded-lg border border-zinc-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-zinc-700">{busy ? "Adding…" : "Add item"}</button>}
      </form>
    </section>
    <section><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Your catalog</h2><span className="text-xs text-zinc-500">{items.length} items</span></div>
      {items.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm text-zinc-500">No catalog items yet. Add your first product or service above.</div> : <div className="grid gap-3">{items.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{item.name}</h3><span className="rounded bg-zinc-100 px-2 py-0.5 text-xs capitalize dark:bg-zinc-800">{item.item_type}</span><span className={`rounded px-2 py-0.5 text-xs ${item.is_active ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800"}`}>{item.is_active ? "Active" : "Hidden"}</span></div><p className="mt-1 text-sm text-zinc-500">{rupees(Number(item.price_paise))}</p>{item.description && <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{item.description}</p>}</div>{canManage && <div className="flex gap-2"><Link href={`/storefront/manage/items/${encodeURIComponent(item.id)}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700">Edit</Link><button disabled={busy} onClick={() => void setItemActive(item, !item.is_active)} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs dark:border-zinc-700">{item.is_active ? "Hide item" : "Publish item"}</button><button disabled={busy} onClick={() => { if (window.confirm(`Permanently remove "${item.name}" from this catalog?`)) void fetch(`/api/storefront/items/${encodeURIComponent(item.id)}?organizationId=${encodeURIComponent(organizationId)}`, { method: "DELETE" }).then(async response => { const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Could not remove item."); setItems(current => current.filter(entry => entry.id !== item.id)); setNotice("Catalog item removed."); }).catch(cause => setError(cause instanceof Error ? cause.message : "Could not remove item.")); }} className="rounded-lg border border-red-300 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:text-red-300">Remove</button></div>}</article>)}</div>}
    </section>
  </main>;
}
