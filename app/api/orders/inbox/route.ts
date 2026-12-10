import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { hasOrganizationPermission } from "@/lib/auth/roles";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";

const transitions: Record<string, readonly string[]> = {
  received: ["accepted", "rejected", "cancelled"],
  accepted: ["fulfilled", "cancelled"],
  rejected: [],
  fulfilled: [],
  cancelled: [],
};

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const organizationId = new URL(request.url).searchParams.get("organizationId");
  const resolved = await resolveOrganizationContext(supabase, user.id, organizationId);
  if (!resolved.ok) return resolved.response;

  const { data, error } = await supabase
    .from("storefront_orders")
    .select("id,storefront_slug,buyer_name,buyer_contact,currency_code,subtotal_paise,order_status,payment_status,created_at,updated_at,storefront_order_items(id,catalog_item_id,item_name,item_type,unit_price_paise,quantity,line_total_paise)")
    .eq("organization_id", resolved.context.organizationId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "Could not load seller orders." }, { status: 500 });
  return NextResponse.json({ orders: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = await readJsonBody<Record<string, unknown>>(request, 4000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  if (typeof body.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id) ||
      typeof body.status !== "string" || !["accepted", "rejected", "fulfilled", "cancelled"].includes(body.status)) {
    return NextResponse.json({ error: "Provide a valid order and next status." }, { status: 400 });
  }
  const resolved = await resolveOrganizationContext(supabase, user.id, typeof body.organizationId === "string" ? body.organizationId : null);
  if (!resolved.ok) return resolved.response;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) {
    return NextResponse.json({ error: "Manager permission required." }, { status: 403 });
  }

  const { data: current, error: readError } = await supabase
    .from("storefront_orders")
    .select("id,order_status")
    .eq("id", body.id)
    .eq("organization_id", resolved.context.organizationId)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: "Could not read this order." }, { status: 500 });
  if (!current) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (!transitions[current.order_status]?.includes(body.status)) {
    return NextResponse.json({ error: "That order status transition is not allowed." }, { status: 409 });
  }

  const { data, error } = await supabase
    .from("storefront_orders")
    .update({ order_status: body.status, updated_at: new Date().toISOString() })
    .eq("id", body.id)
    .eq("organization_id", resolved.context.organizationId)
    .eq("order_status", current.order_status)
    .select("id,order_status,updated_at")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not update order status." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Order changed in another session. Refresh and try again." }, { status: 409 });
  return NextResponse.json({ order: data, paymentStatus: "unchanged" }, { headers: { "Cache-Control": "no-store" } });
}
