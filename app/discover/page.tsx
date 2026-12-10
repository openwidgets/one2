"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

type DiscoveryItem = {
  id: string;
  name: string;
  description: string;
  itemType: "product" | "service";
  pricePaise: number;
  currency: string;
  seller: { slug: string; name: string; city: string };
};

const money = (paise: number, currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 2 }).format(paise / 100);

export default function DiscoverPage() {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 2) {
      setError("Enter at least 2 characters to search.");
      return;
    }
    setBusy(true);
    setError("");
    setSearched(true);
    try {
      const params = new URLSearchParams({ q: term });
      if (city.trim()) params.set("city", city.trim());
      const response = await fetch(`/api/discovery?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Search is temporarily unavailable.");
      setItems(Array.isArray(payload.items) ? payload.items : []);
    } catch (cause) {
      setItems([]);
      setError(cause instanceof Error ? cause.message : "Search is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-zinc-500">one2 local network</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Discover local products & services</h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-500">Search published seller catalogs and open a storefront to contact the business directly.</p>
      </div>

      <form onSubmit={search} className="grid gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800 sm:grid-cols-[minmax(0,1fr)_minmax(180px,240px)_auto]">
        <label className="grid gap-1.5 text-sm">
          What are you looking for?
          <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} minLength={2} required placeholder="e.g. tailoring, coffee, plumbing" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" />
        </label>
        <label className="grid gap-1.5 text-sm">
          City (optional)
          <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={120} placeholder="e.g. Hosur" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2.5 dark:border-zinc-700" />
        </label>
        <button type="submit" disabled={busy} className="self-end rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Searching…" : "Search"}</button>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      <section className="mt-8" aria-live="polite">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{searched ? "Search results" : "Start with a search"}</h2>
          {searched && <span className="text-xs text-zinc-500">{items.length} found</span>}
        </div>
        {!searched && <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">Try a product or service name. Add a city to narrow the results.</p>}
        {searched && !busy && !error && items.length === 0 && <p className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">No published listings matched that search. Try another name or city.</p>}
        {items.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="flex flex-col rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">{item.name}</h3>
                  <p className="mt-1 text-xs capitalize text-zinc-500">{item.itemType}</p>
                </div>
                <p className="shrink-0 font-semibold tabular-nums">{money(Number(item.pricePaise), item.currency)}</p>
              </div>
              {item.description && <p className="mt-3 line-clamp-3 text-sm text-zinc-600 dark:text-zinc-400">{item.description}</p>}
              <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.seller.name}</p>
                  {item.seller.city && <p className="text-xs text-zinc-500">{item.seller.city}</p>}
                </div>
                <Link href={`/s/${encodeURIComponent(item.seller.slug)}`} className="shrink-0 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium dark:border-zinc-700">View store</Link>
              </div>
            </article>
          ))}
        </div>}
      </section>
      <p className="mt-8 text-xs text-zinc-500">Listings are provided by participating sellers. Availability and final pricing should be confirmed with the seller.</p>
    </main>
  );
}
