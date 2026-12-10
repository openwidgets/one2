import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { hasOrganizationPermission } from "@/lib/auth/roles";
import { readJsonBody } from "@/lib/security/request-validation";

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
  const { data, error } = await supabase.from("storefront_enquiries")
    .select("id,buyer_name,buyer_contact,message,status,seller_note,created_at,updated_at,storefront_slug")
    .eq("id", id).eq("organization_id", resolved.context.organizationId).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load enquiry." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
  return NextResponse.json({ enquiry: data }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = await readJsonBody<Record<string, unknown>>(request, 6000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  const resolved = await resolveOrganizationContext(supabase, user.id, typeof body.organizationId === "string" ? body.organizationId : null);
  if (!resolved.ok) return resolved.response;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) return NextResponse.json({ error: "Manager permission required." }, { status: 403 });

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status !== undefined) {
    if (!["new", "contacted", "closed"].includes(String(body.status))) return NextResponse.json({ error: "Invalid enquiry status." }, { status: 400 });
    update.status = body.status;
  }
  if (body.sellerNote !== undefined) {
    if (typeof body.sellerNote !== "string" || body.sellerNote.length > 4000) return NextResponse.json({ error: "Internal note must be 4,000 characters or fewer." }, { status: 400 });
    update.seller_note = body.sellerNote.trim();
  }
  if (Object.keys(update).length === 1) return NextResponse.json({ error: "No enquiry changes supplied." }, { status: 400 });
  const { id } = await context.params;
  const { data, error } = await supabase.from("storefront_enquiries").update(update)
    .eq("id", id).eq("organization_id", resolved.context.organizationId)
    .select("id,status,seller_note,updated_at").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not save enquiry changes." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
  return NextResponse.json({ enquiry: data }, { headers: { "Cache-Control": "no-store" } });
}
