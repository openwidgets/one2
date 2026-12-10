"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { getAvailableDeliveryStatuses } from "@/lib/orders/delivery-status";

type Item = { id: string; item_name: string; item_type: string; unit_price_paise: number; quantity: number; line_total_paise: number };
type Event = { id: string; event_type: string; previous_status: string | null; new_status: string; created_at: string; actor_user_id: string | null };
type Delivery = { id: string; carrier_name: string; tracking_reference: string; tracking_url: string; delivery_status: string; created_at: string; updated_at: string };
type Order = { id: string; storefront_slug: string; buyer_name: string; buyer_contact: string; currency_code: string; subtotal_paise: number; order_status: string; payment_status: string; created_at: string; updated_at: string; storefront_order_items: Item[] };
const money = (paise: number) => (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const deliveryTransitions: Record<string, string[]> = {
  assigned: ["picked_up", "cancelled"],
  picked_up: ["in_transit", "failed", "cancelled"],
  in_transit: ["delivered", "failed"],
  delivered: [],
  failed: ["in_transit", "cancelled"],
  cancelled: [],
};
const safeCarrierUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
};

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { organizationId, loading: workspaceLoading, apiUrl } = useWorkspace();
  const [order, setOrder] = useState<Order | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [carrierName, setCarrierName] = useState("");
  const [trackingReference, setTrackingReference] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState("assigned");
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliveryMessage, setDeliveryMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadRequestId = useRef(0);
  const saveRequestId = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (!organizationId) { setLoading(false); setOrder(null); setEvents([]); setDelivery(null); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch(apiUrl(`/api/orders/inbox/${encodeURIComponent(params.id)}?organizationId=${encodeURIComponent(organizationId)}`), { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load order.");
      if (requestId !== loadRequestId.current) return;
      setOrder(payload.order);
      setEvents(payload.events || []);
      setDelivery(payload.delivery || null);
      setCarrierName(payload.delivery?.carrier_name || "");
      setTrackingReference(payload.delivery?.tracking_reference || "");
      setTrackingUrl(payload.delivery?.tracking_url || "");
      setDeliveryStatus(payload.delivery?.delivery_status || "assigned");
    } catch (cause) {
      if (requestId === loadRequestId.current) setError(cause instanceof Error ? cause.message : "Could not load order.");
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [organizationId, apiUrl, params.id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    saveRequestId.current += 1;
    setSavingDelivery(false);
  }, [organizationId]);

  async function saveDelivery(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestId = ++saveRequestId.current;
    const requestOrganizationId = organizationId;
    setSavingDelivery(true);
    setDeliveryMessage("");
    try {
      const response = await fetch(apiUrl(`/api/orders/inbox/${encodeURIComponent(params.id)}/delivery`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: requestOrganizationId, carrierName, trackingReference, trackingUrl, status: deliveryStatus }),
      });
      const payload = await response.json();
      if (requestId !== saveRequestId.current || requestOrganizationId !== organizationId) return;
      if (response.status === 409) await load();
      if (!response.ok) throw new Error(payload.error || "Could not save delivery details.");
      if (requestId !== saveRequestId.current || requestOrganizationId !== organizationId) return;
      setDelivery(payload.delivery);
      setDeliveryMessage("Delivery details saved.");
      await load();
    } catch (cause) {
      if (requestId === saveRequestId.current && requestOrganizationId === organizationId) setDeliveryMessage(cause instanceof Error ? cause.message : "Could not save delivery details.");
    } finally {
      if (requestId === saveRequestId.current) setSavingDelivery(false);
    }
  }

  const carrierUrl = delivery ? safeCarrierUrl(delivery.tracking_url) : null;

  if (workspaceLoading || loading) return <main className="mx-auto max-w-3xl px-6 py-12 text-sm text-zinc-500">Loading order details…</main>;
  if (!order) return <main className="mx-auto max-w-3xl px-6 py-12"><p role="alert" className="text-sm text-red-700">{error || "Order not found."}</p><Link href="/orders" className="mt-4 inline-block underline">Back to orders</Link></main>;

  return <main className="mx-auto max-w-3xl px-6 py-10 print:max-w-none print:px-0">
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden"><Link href="/orders" className="text-sm underline">← Back to orders</Link><button onClick={() => window.print()} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Print order summary</button></div>
    <div className="mt-6 flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-zinc-500">one2 · Seller order</p><h1 className="mt-1 text-2xl font-semibold">Order #{order.id.slice(0, 8)}</h1><p className="mt-2 text-sm text-zinc-500">{new Date(order.created_at).toLocaleString("en-IN")}</p></div><div className="text-right"><p className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs capitalize dark:bg-zinc-800">{order.order_status}</p><p className="mt-2 text-xs text-zinc-500">Payment: <strong className="capitalize">{order.payment_status}</strong></p></div></div>
    <section className="mt-7 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Buyer details</h2><p className="mt-3 font-medium">{order.buyer_name}</p><p className="mt-1 text-sm text-zinc-500">{order.buyer_contact}</p><div className="mt-4 flex flex-wrap gap-2 print:hidden">{order.buyer_contact.includes("@") ? <a href={`mailto:${order.buyer_contact}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Email buyer</a> : <a href={`tel:${order.buyer_contact.replace(/[^+\\d]/g, "")}`} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">Call buyer</a>}</div><p className="mt-4 text-xs text-zinc-500">Storefront: /s/{order.storefront_slug}</p></section>
    <section className="mt-6 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Order items</h2><div className="mt-4 grid gap-3">{order.storefront_order_items.map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-3 border-b border-zinc-100 pb-3 text-sm last:border-0 dark:border-zinc-800"><div><p className="font-medium">{item.item_name}</p><p className="mt-1 text-xs text-zinc-500">{item.item_type} · {money(item.unit_price_paise)} × {item.quantity}</p></div><strong>{money(item.line_total_paise)}</strong></div>)}</div><div className="mt-4 flex justify-between border-t border-zinc-200 pt-4 font-semibold dark:border-zinc-700"><span>Order subtotal</span><span>{money(order.subtotal_paise)}</span></div><p className="mt-3 text-xs text-zinc-500">This is the catalogue subtotal snapshot. Tax, delivery charges and final invoice are not included.</p></section>
    <section className="mt-6 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800 print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Delivery handoff</h2><p className="mt-1 text-xs text-zinc-500">Record a courier arranged outside one2. This does not book a courier or verify a delivery.</p></div>{delivery && <p className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs capitalize dark:bg-zinc-800">{delivery.delivery_status.replaceAll("_", " ")}</p>}</div>
      <form onSubmit={saveDelivery} className="mt-4 grid gap-3">
        <label className="grid gap-1 text-sm">Carrier / courier name<input required minLength={2} maxLength={100} value={carrierName} disabled={savingDelivery} onChange={(e) => setCarrierName(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" placeholder="Courier or delivery partner" /></label>
        <label className="grid gap-1 text-sm">Tracking reference<input maxLength={160} value={trackingReference} disabled={savingDelivery} onChange={(e) => setTrackingReference(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" placeholder="AWB / tracking ID" /></label>
        <label className="grid gap-1 text-sm">Tracking link (HTTPS)<input type="url" value={trackingUrl} disabled={savingDelivery} onChange={(e) => setTrackingUrl(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" placeholder="https://carrier.example/track/..." /></label>
        <label className="grid gap-1 text-sm">Delivery status<select value={deliveryStatus} disabled={savingDelivery} onChange={(e) => setDeliveryStatus(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700">{(delivery ? getAvailableDeliveryStatuses(delivery.delivery_status) : ["assigned"]).map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
        <div className="flex flex-wrap items-center gap-3"><button disabled={savingDelivery} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{savingDelivery ? "Saving…" : delivery ? "Update delivery" : "Record courier handoff"}</button>{deliveryMessage && <p role="status" className="text-xs text-zinc-500">{deliveryMessage}</p>}</div>
      </form>
      {carrierUrl && <a href={carrierUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm underline">Open carrier tracking page</a>}
    </section>
    <section className="mt-6 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800"><h2 className="font-semibold">Order history</h2>{events.length === 0 ? <p className="mt-3 text-sm text-zinc-500">No recorded events yet. Apply migration 0064 to enable the immutable history log.</p> : <ol className="mt-4 grid gap-4">{events.map((event) => <li key={event.id} className="border-l-2 border-zinc-200 pl-4 dark:border-zinc-700"><p className="text-sm font-medium">{event.event_type === "order_received" ? "Order received" : `Status changed: ${event.previous_status} → ${event.new_status}`}</p><p className="mt-1 text-xs text-zinc-500">{new Date(event.created_at).toLocaleString("en-IN")}</p></li>)}</ol>}</section>
    <p className="mt-6 text-xs text-zinc-500">Payment status is independently verified. This order summary is not a tax invoice or proof of payment.</p>
  </main>;
}
