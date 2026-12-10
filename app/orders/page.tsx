"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/workspace-context";

type OrderItem = { id: string; item_name: string; item_type: string; unit_price_paise: number; quantity: number; line_total_paise: number };
type Order = { id: string; storefront_slug: string; buyer_name: string; buyer_contact: string; currency_code: string; subtotal_paise: number; order_status: "received"|"accepted"|"rejected"|"fulfilled"|"cancelled"; payment_status: string; created_at: string; updated_at: string; storefront_order_items: OrderItem[] };
const money = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const next: Record<Order["order_status"], Order["order_status"][]> = {
  received: ["accepted", "rejected", "cancelled"], accepted: ["fulfilled", "cancelled"], rejected: [], fulfilled: [], cancelled: [],
};

export default function OrdersPage() {
  const { organizationId, workspaces, role, loading: workspaceLoading, apiUrl } = useWorkspace();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const loadedOrganizationId = useRef<string | null>(null);
  const loadRequestId = useRef(0);
  const statusRequestId = useRef(0);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const canManage = ["owner", "admin", "manager"].includes(role);

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (!organizationId) { setOrders([]); setLoading(false); setRefreshing(false); loadedOrganizationId.current = null; return; }
    if (loadedOrganizationId.current === organizationId) setRefreshing(true);
    else { setOrders([]); setLoading(true); }
    setError("");
    try {
      const response = await fetch(apiUrl(`/api/orders/inbox?organizationId=${encodeURIComponent(organizationId)}`), { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load orders.");
      if (requestId !== loadRequestId.current) return;
      setOrders(Array.isArray(payload.orders) ? payload.orders : []);
      loadedOrganizationId.current = organizationId;
    } catch (cause) {
      if (requestId === loadRequestId.current) setError(cause instanceof Error ? cause.message : "Could not load orders.");
    } finally {
      if (requestId === loadRequestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, [organizationId, apiUrl]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    statusRequestId.current += 1;
    setBusyId("");
  }, [organizationId]);

  async function changeStatus(order: Order, status: Order["order_status"]) {
    const requestId = ++statusRequestId.current;
    const requestOrganizationId = organizationId;
    setBusyId(order.id); setError("");
    try {
      const response = await fetch("/api/orders/inbox", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: requestOrganizationId, id: order.id, status }),
      });
      const payload = await response.json();
      if (requestId !== statusRequestId.current || requestOrganizationId !== organizationId) return;
      if (response.status === 409) await load();
      if (!response.ok) throw new Error(payload.error || "Could not update order.");
      if (requestId !== statusRequestId.current || requestOrganizationId !== organizationId) return;
      setOrders((current) => current.map((entry) => entry.id === order.id ? { ...entry, order_status: payload.order.order_status, updated_at: payload.order.updated_at } : entry));
    } catch (cause) {
      if (requestId === statusRequestId.current && requestOrganizationId === organizationId) setError(cause instanceof Error ? cause.message : "Could not update order.");
    } finally {
      if (requestId === statusRequestId.current) setBusyId("");
    }
  }

  const visible = useMemo(() => filter === "all" ? orders : orders.filter((order) => order.order_status === filter), [orders, filter]);
  if (workspaceLoading || loading) return <main className="mx-auto max-w-5xl px-6 py-12 text-sm text-zinc-500">Loading seller orders…</main>;
  if (!organizationId) return <main className="mx-auto max-w-4xl px-6 py-12"><h1 className="text-2xl font-semibold">Seller orders</h1><p className="mt-3 text-sm text-zinc-500">Create or join an organization to view orders.</p><Link className="mt-5 inline-block underline" href="/settings/organization">Organization settings →</Link></main>;

  return <main className="mx-auto max-w-5xl px-6 py-10">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-zinc-500">Seller workspace · {workspaces.find((w) => w.id === organizationId)?.name}</p><h1 className="mt-1 text-2xl font-semibold">Orders</h1><p className="mt-2 text-sm text-zinc-500">Review buyer order requests and update fulfilment status.</p></div><Link href="/dashboard" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Dashboard</Link></div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm">Filter <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"><option value="all">All orders</option>{["received","accepted","rejected","fulfilled","cancelled"].map((s) => <option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label><button onClick={() => void load()} disabled={refreshing} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-zinc-700">{refreshing ? "Refreshing…" : "Refresh"}</button></div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
    {!canManage && <p className="mb-4 text-sm text-zinc-500">You can view orders. Only an owner, admin or manager can update order status.</p>}
    <p className="mb-3 text-xs text-zinc-500">Showing {visible.length} of {orders.length} orders</p>
    {visible.length === 0 ? <div className="rounded-xl border border-dashed p-10 text-center text-sm text-zinc-500">No orders yet. Buyer order requests from your storefront will appear here.</div> :
      <div className="grid gap-4">{visible.map((order) => <article key={order.id} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><Link href={`/orders/${encodeURIComponent(order.id)}`} className="font-mono text-xs text-zinc-500 underline">#{order.id.slice(0,8)} · View details</Link><h2 className="mt-1 font-semibold">{order.buyer_name}</h2><p className="mt-1 text-sm text-zinc-500">{order.buyer_contact}</p></div><div className="text-right"><span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs capitalize dark:bg-zinc-800">{order.order_status}</span><p className="mt-2 text-xs text-zinc-500">Payment: <strong className="font-medium capitalize">{order.payment_status}</strong></p></div></div>
        <div className="mt-4 grid gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">{(order.storefront_order_items||[]).map((item) => <div key={item.id} className="flex justify-between gap-3 text-sm"><span>{item.item_name} × {item.quantity}</span><span>{money(item.line_total_paise)}</span></div>)}</div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800"><div><p className="text-xs text-zinc-500">{new Date(order.created_at).toLocaleString("en-IN")} · /s/{order.storefront_slug}</p><p className="mt-1 font-semibold">{money(order.subtotal_paise)}</p></div><div className="flex flex-wrap gap-2">{canManage && next[order.order_status].map((status) => <button key={status} disabled={busyId===order.id} onClick={() => void changeStatus(order,status)} className="rounded-lg border border-zinc-300 px-3 py-2 text-xs capitalize disabled:opacity-50 dark:border-zinc-700">{status}</button>)}</div></div>
      </article>)}</div>}
  </main>;
}
