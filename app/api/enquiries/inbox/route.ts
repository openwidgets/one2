import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { hasOrganizationPermission } from "@/lib/auth/roles";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const organizationId = new URL(request.url).searchParams.get("organizationId");
  const resolved = await resolveOrganizationContext(supabase, user.id, organizationId);
  if (!resolved.ok) return resolved.response;
  const { data, error } = await supabase.from("storefront_enquiries")
    .select("id,buyer_name,buyer_contact,message,status,created_at,storefront_slug")
    .eq("organization_id", resolved.context.organizationId)
    .order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Could not load seller enquiries." }, { status: 503 });
  return NextResponse.json({ enquiries: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = await readJsonBody<Record<string, unknown>>(request, 6000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  const resolved = await resolveOrganizationContext(supabase, user.id, typeof body.organizationId === "string" ? body.organizationId : null);
  if (!resolved.ok) return resolved.response;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) return NextResponse.json({ error: "Manager permission required." }, { status: 403 });
  const id = typeof body.id === "string" ? body.id : "";
  const status = body.status;
  if (!id || !["new", "contacted", "closed"].includes(String(status))) return NextResponse.json({ error: "Provide a valid enquiry ID and status." }, { status: 400 });
  const { data, error } = await supabase.from("storefront_enquiries").update({ status, updated_at: new Date().toISOString() })
    .eq("id", id).eq("organization_id", resolved.context.organizationId)
    .select("id,status").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not update enquiry." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Enquiry not found." }, { status: 404 });
  return NextResponse.json({ enquiry: data });
}
