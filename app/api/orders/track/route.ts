import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const ip = request.headers.get("x-real-ip") || "unknown";
  const limited = await enforceRateLimit({ key: \`buyer-track:\${ip}\`, limit: 30, windowSeconds: 600 });
  if (limited) return limited;
  const parsed = await readJsonBody<Record<string, unknown>>(request, 2000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const { orderId, trackingToken } = parsed.data;
  if (typeof orderId !== "string" || !uuid.test(orderId) ||
      typeof trackingToken !== "string" || !uuid.test(trackingToken)) {
    return NextResponse.json({ error: "This tracking link is invalid or incomplete." }, { status: 400 });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("one2_get_buyer_order_tracking", {
    p_order_id: orderId, p_tracking_token: trackingToken,
  });
  if (error) return NextResponse.json({ error: "Order tracking is temporarily unavailable." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Order not found. Check the private tracking link you received." }, { status: 404 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
