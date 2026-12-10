import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { hasOrganizationPermission } from "@/lib/auth/roles";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const parsed = await readJsonBody<Record<string, unknown>>(request, 12000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  const resolved = await resolveOrganizationContext(
    supabase,
    user.id,
    typeof body.organizationId === "string" ? body.organizationId : null
  );
  if (!resolved.ok) return resolved.response;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) {
    return NextResponse.json({ error: "Manager permission required." }, { status: 403 });
  }

  const { id } = await context.params;
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 160) {
      return NextResponse.json({ error: "Item name must be 2–160 characters." }, { status: 400 });
    }
    patch.name = body.name.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 2000) {
      return NextResponse.json({ error: "Description must be 2,000 characters or fewer." }, { status: 400 });
    }
    patch.description = body.description;
  }
  if (body.pricePaise !== undefined) {
    if (!Number.isSafeInteger(body.pricePaise) || Number(body.pricePaise) < 0) {
      return NextResponse.json({ error: "Price must be a non-negative integer in paise." }, { status: 400 });
    }
    patch.price_paise = body.pricePaise;
  }
  if (body.itemType !== undefined) {
    if (body.itemType !== "product" && body.itemType !== "service") {
      return NextResponse.json({ error: "Item type must be product or service." }, { status: 400 });
    }
    patch.item_type = body.itemType;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return NextResponse.json({ error: "isActive must be boolean." }, { status: 400 });
    patch.is_active = body.isActive;
  }

  const { data, error } = await supabase
    .from("storefront_items")
    .update(patch)
    .eq("id", id)
    .eq("organization_id", resolved.context.organizationId)
    .select("id,name,description,item_type,price_paise,currency_code,is_active")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not update catalog item." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request, context: RouteContext) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const url = new URL(request.url);
  const resolved = await resolveOrganizationContext(supabase, user.id, url.searchParams.get("organizationId"));
  if (!resolved.ok) return resolved.response;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) {
    return NextResponse.json({ error: "Manager permission required." }, { status: 403 });
  }

  const { id } = await context.params;
  const { data, error } = await supabase
    .from("storefront_items")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", resolved.context.organizationId)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not deactivate catalog item." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
