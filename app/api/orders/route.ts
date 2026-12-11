import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";

function trackingResponse(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-real-ip") || "unknown";
  const limited = await enforceRateLimit({ key: `public-order:${ip}`, limit: 5, windowSeconds: 600 });
  if (limited) {
    limited.headers.set("Cache-Control", "no-store, max-age=0");
    limited.headers.set("Referrer-Policy", "no-referrer");
    return limited;
  }

  const parsed = await readJsonBody<Record<string, unknown>>(request, 12000);
  if (!parsed.ok) return trackingResponse({ error: parsed.error }, parsed.status);
  const body = parsed.data;
  if (typeof body.slug !== "string" || typeof body.name !== "string" ||
      typeof body.contact !== "string" || !Array.isArray(body.items)) {
    return trackingResponse({ error: "Provide storefront, buyer and order details." }, 400);
  }
  const slug = body.slug.trim().toLowerCase();
  const name = body.name.trim();
  const contact = body.contact.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 48 ||
      name.length < 2 || name.length > 100 ||
      contact.length < 5 || contact.length > 160 || /[\r\n]/.test(contact)) {
    return trackingResponse({ error: "Check the storefront, buyer name and contact details." }, 400);
  }
  if (body.items.length < 1 || body.items.length > 20 ||
      !body.items.every((item) => item && typeof item === "object" &&
        typeof (item as Record<string, unknown>).itemId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test((item as Record<string, string>).itemId) &&
        Number.isInteger((item as Record<string, unknown>).quantity) &&
        Number((item as Record<string, unknown>).quantity) >= 1 &&
        Number((item as Record<string, unknown>).quantity) <= 99)) {
    return trackingResponse({ error: "Select valid catalog items and quantities." }, 400);
  }
  const ids = body.items.map((item) => (item as Record<string, unknown>).itemId);
  if (new Set(ids).size !== ids.length) return trackingResponse({ error: "Remove duplicate item entries." }, 400);

  const trackingToken = randomUUID();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("one2_create_storefront_order_with_tracking", {
    p_slug: slug,
    p_buyer_name: name,
    p_buyer_contact: contact,
    p_items: body.items,
    p_tracking_token: trackingToken,
  });
  if (error || !data?.[0]) {
    return trackingResponse({ error: "Could not place this order. The seller's catalogue may have changed." }, 400);
  }
  const order = data[0] as { order_id: string; subtotal_paise: number; currency_code: string };
  return trackingResponse({
    success: true,
    order: { id: order.order_id, subtotalPaise: Number(order.subtotal_paise), currencyCode: order.currency_code, paymentStatus: "unpaid", trackingToken },
    message: "Order request received. Payment has not been collected.",
  }, 201);
}
