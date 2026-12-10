import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { hasOrganizationPermission } from "@/lib/auth/roles";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const transitions: Record<string, readonly string[]> = {
  assigned: ["picked_up", "cancelled"],
  picked_up: ["in_transit", "failed", "cancelled"],
  in_transit: ["delivered", "failed"],
  delivered: [],
  failed: ["in_transit", "cancelled"],
  cancelled: [],
};

export async function PUT(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await context.params;
  if (!uuid.test(id)) return NextResponse.json({ error: "Invalid order reference." }, { status: 400 });

  const parsed = await readJsonBody<Record<string, unknown>>(request, 5000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  if (typeof body.carrierName !== "string" || typeof body.trackingReference !== "string" ||
      typeof body.trackingUrl !== "string" || typeof body.status !== "string") {
    return NextResponse.json({ error: "Provide carrier, tracking details and delivery status." }, { status: 400 });
  }
  const carrierName = body.carrierName.trim();
  const trackingReference = body.trackingReference.trim();
  const trackingUrl = body.trackingUrl.trim();
  const status = body.status;
  if (carrierName.length < 2 || carrierName.length > 100 || trackingReference.length > 160 ||
      trackingUrl.length > 1000 || !["assigned", "picked_up", "in_transit", "delivered", "failed", "cancelled"].includes(status)) {
    return NextResponse.json({ error: "Check carrier name, tracking details and delivery status." }, { status: 400 });
  }
  if (trackingUrl) {
    let parsedUrl: URL;
    try { parsedUrl = new URL(trackingUrl); }
    catch { return NextResponse.json({ error: "Tracking link must be a valid HTTPS URL." }, { status: 400 }); }
    if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password ||
        /[\r\n]/.test(trackingUrl)) {
      return NextResponse.json({ error: "Tracking link must be a valid HTTPS URL without embedded credentials." }, { status: 400 });
    }
  }

  const resolved = await resolveOrganizationContext(supabase, user.id, typeof body.organizationId === "string" ? body.organizationId : null);
  if (!resolved.ok) return resolved.response;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) {
    return NextResponse.json({ error: "Manager permission required." }, { status: 403 });
  }

  const { data: order, error: orderError } = await supabase.from("storefront_orders")
    .select("id,order_status").eq("id", id)
    .eq("organization_id", resolved.context.organizationId).maybeSingle();
  if (orderError) return NextResponse.json({ error: "Could not verify order." }, { status: 503 });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (["rejected", "cancelled"].includes(order.order_status)) {
    return NextResponse.json({ error: "Delivery cannot be assigned to a rejected or cancelled order." }, { status: 409 });
  }

  const { data: existing, error: existingError } = await supabase.from("storefront_order_deliveries")
    .select("id,delivery_status").eq("order_id", id)
    .eq("organization_id", resolved.context.organizationId).maybeSingle();
  if (existingError) return NextResponse.json({ error: "Delivery tracking is unavailable. Apply migration 0065." }, { status: 503 });

  if (existing && !transitions[existing.delivery_status]?.includes(status) && existing.delivery_status !== status) {
    return NextResponse.json({ error: "That delivery status transition is not allowed." }, { status: 409 });
  }
  const values = {
    carrier_name: carrierName, tracking_reference: trackingReference,
    tracking_url: trackingUrl, delivery_status: status, updated_at: new Date().toISOString(),
  };
  const selection = "id,carrier_name,tracking_reference,tracking_url,delivery_status,created_at,updated_at";
  const result = existing
    ? await supabase.from("storefront_order_deliveries").update(values)
        .eq("id", existing.id)
        .eq("organization_id", resolved.context.organizationId)
        .eq("delivery_status", existing.delivery_status)
        .select(selection)
        .maybeSingle()
    : await supabase.from("storefront_order_deliveries").insert({
        ...values, order_id: id, organization_id: resolved.context.organizationId,
      }).select(selection).single();
  if (result.error) return NextResponse.json({ error: "Could not save delivery tracking." }, { status: 503 });
  if (!result.data) return NextResponse.json({ error: "Delivery status changed in another session. Refresh and try again." }, { status: 409 });
  return NextResponse.json({ delivery: result.data }, { headers: { "Cache-Control": "no-store" } });
}
