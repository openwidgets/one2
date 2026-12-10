"use client";

import { useEffect, useRef, useState } from "react";

type TrackingData = {
  order: { id: string; storefrontSlug: string; sellerName: string; currencyCode: string; subtotalPaise: number; orderStatus: string; paymentStatus: string; createdAt: string };
  items: { name: string; type: string; unitPricePaise: number; quantity: number; lineTotalPaise: number }[];
  orderEvents: { eventType: string; previousStatus: string | null; newStatus: string; createdAt: string }[];
  delivery: null | { carrierName: string; trackingReference: string; trackingUrl: string; status: string; updatedAt: string };
  deliveryEvents: { eventType: string; previousStatus: string | null; newStatus: string; carrierName: string; trackingReference: string; createdAt: string }[];
};

const money = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const pretty = (value: string) => value.replaceAll("_", " ");
const safeCarrierUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
};

export function BuyerOrderTracking({ orderId }: { orderId: string }) {
  const tokenRef = useRef<string | null>(null);
  const previousOrderIdRef = useRef(orderId);
  const [data, setData] = useState<TrackingData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const orderChanged = previousOrderIdRef.current !== orderId;
    if (orderChanged) {
      previousOrderIdRef.current = orderId;
      tokenRef.current = null;
      setData(null);
      setLoading(true);
      setRefreshing(false);
    } else if (refreshKey > 0) setRefreshing(true);
    else setLoading(true);
    setError("");
    if (tokenRef.current === null) {
      tokenRef.current = window.location.hash.slice(1);
      if (tokenRef.current) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    }
    const token = tokenRef.current;
    if (!token) { setError("The private tracking token is missing. Open the original link from your order confirmation."); setLoading(false); setRefreshing(false); return; }
    let cancelled = false;
    fetch("/api/orders/track", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, trackingToken: token }), cache: "no-store",
    }).then(async (response) => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load tracking.");
      if (!cancelled) setData(payload);
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load tracking.");
    }).finally(() => { if (!cancelled) { setLoading(false); setRefreshing(false); } });
    return () => { cancelled = true; };
  }, [orderId, refreshKey]);

  if (loading) return <p className="text-sm text-zinc-500">Loading your order status…</p>;
  if (!data) return <p role="alert" className="rounded-xl border border-zinc-200 p-4 text-sm text-zinc-600 dark:border-zinc-800">{error || "Order tracking is unavailable."}</p>;
  const { order, items, orderEvents, delivery, deliveryEvents } = data;
  const carrierUrl = delivery ? safeCarrierUrl(delivery.trackingUrl) : null;
  return <div className="grid gap-6">
    <div className="flex justify-end"><button type="button" onClick={() => setRefreshKey((current) => current + 1)} disabled={refreshing} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-zinc-700">{refreshing ? "Refreshing…" : "Refresh status"}</button></div>
    {error && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Could not refresh: {error}. Showing the last loaded status.</p>}
    <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <p className="text-xs text-zinc-500">Order reference</p><h1 className="mt-1 font-mono text-xl">{order.id}</h1>
      <p className="mt-3 text-sm text-zinc-500">Seller: {order.sellerName}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <p className="rounded-lg bg-zinc-100 p-3 text-sm capitalize dark:bg-zinc-800">Order: <strong>{pretty(order.orderStatus)}</strong></p>
        <p className="rounded-lg bg-zinc-100 p-3 text-sm capitalize dark:bg-zinc-800">Payment: <strong>{pretty(order.paymentStatus)}</strong></p>
      </div>
      <p className="mt-3 text-xs text-zinc-500">Payment is shown separately from order and delivery status. This page does not collect payment.</p>
    </section>
    <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="font-semibold">Items</h2>
      <div className="mt-3 grid gap-3">{items.map((item, index) => <div key={index} className="flex justify-between gap-3 text-sm"><span>{item.name} × {item.quantity}</span><strong>{money(item.lineTotalPaise)}</strong></div>)}</div>
      <div className="mt-4 flex justify-between border-t border-zinc-200 pt-3 font-semibold dark:border-zinc-700"><span>Subtotal</span><span>{money(order.subtotalPaise)}</span></div>
    </section>
    <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="font-semibold">Delivery</h2>
      {!delivery ? <p className="mt-2 text-sm text-zinc-500">The seller has not added courier tracking yet.</p> : <>
        <p className="mt-2 text-sm">{delivery.carrierName} · <strong className="capitalize">{pretty(delivery.status)}</strong></p>
        {delivery.trackingReference && <p className="mt-1 text-sm text-zinc-500">Tracking reference: {delivery.trackingReference}</p>}
        {carrierUrl && <a href={carrierUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm underline">Open carrier tracking</a>}
      </>}
      {deliveryEvents.length > 0 && <ol className="mt-4 grid gap-3 border-l-2 border-zinc-200 pl-4 dark:border-zinc-700">{deliveryEvents.map((event, index) => <li key={index}><p className="text-sm font-medium capitalize">{pretty(event.newStatus)}</p><p className="text-xs text-zinc-500">{new Date(event.createdAt).toLocaleString("en-IN")}</p></li>)}</ol>}
    </section>
    <section className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="font-semibold">Order updates</h2>
      <ol className="mt-3 grid gap-3">{orderEvents.map((event, index) => <li key={index} className="border-l-2 border-zinc-200 pl-4 dark:border-zinc-700"><p className="text-sm font-medium capitalize">{event.eventType === "order_received" ? "Order received" : pretty(event.newStatus)}</p><p className="text-xs text-zinc-500">{new Date(event.createdAt).toLocaleString("en-IN")}</p></li>)}</ol>
    </section>
  </div>;
}
