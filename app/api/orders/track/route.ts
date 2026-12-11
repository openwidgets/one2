import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const limited = await enforceRateLimit({ key: `buyer-track:${ip}`, limit: 30, windowSeconds: 600 });
  if (limited) {\n    limited.headers.set("Cache-Control", "no-store, max-age=0");\n    limited.headers.set("Referrer-Policy", "no-referrer");\n    return limited;\n  }
  const parsed = await readJsonBody<Record<string, unknown>>(request, 2000);
  if (!parsed.ok) return trackingResponse({ error: parsed.error }, parsed.status);
  const { orderId, trackingToken } = parsed.data;
  if (typeof orderId !== "string" || !uuid.test(orderId) ||
      typeof trackingToken !== "string" || !uuid.test(trackingToken)) {
    return trackingResponse({ error: "This tracking link is invalid or incomplete." }, 400);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("one2_get_buyer_order_tracking", {
    p_order_id: orderId, p_tracking_token: trackingToken,
  });
  if (error) return trackingResponse({ error: "Order tracking is temporarily unavailable." }, 503);
  if (!data) return trackingResponse({ error: "Order not found. Check the private tracking link you received." }, 404);
  return trackingResponse(data as Record<string, unknown>);
}
