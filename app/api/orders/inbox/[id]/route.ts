import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const organizationId = new URL(request.url).searchParams.get("organizationId");
  const resolved = await resolveOrganizationContext(supabase, user.id, organizationId);
  if (!resolved.ok) return resolved.response;
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid order reference." }, { status: 400 });
  }

  const { data: order, error } = await supabase.from("storefront_orders")
    .select("id,storefront_slug,buyer_name,buyer_contact,currency_code,subtotal_paise,order_status,payment_status,created_at,updated_at,storefront_order_items(id,catalog_item_id,item_name,item_type,unit_price_paise,quantity,line_total_paise)")
    .eq("id", id).eq("organization_id", resolved.context.organizationId).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load order." }, { status: 503 });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const { data: events, error: eventsError } = await supabase.from("storefront_order_events")
    .select("id,event_type,previous_status,new_status,created_at,actor_user_id")
    .eq("order_id", id).eq("organization_id", resolved.context.organizationId)
    .order("created_at", { ascending: true }).limit(100);
  if (eventsError) return NextResponse.json({ error: "Order loaded, but its status history is unavailable. Apply migration 0064." }, { status: 503 });
  return NextResponse.json({ order, events: events || [] }, { headers: { "Cache-Control": "no-store" } });
}
