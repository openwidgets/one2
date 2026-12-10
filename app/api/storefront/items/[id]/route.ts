import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { hasOrganizationPermission } from "@/lib/auth/roles";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function authorize(request: Request, organizationId: unknown) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { error: NextResponse.json({ error: "Sign in required." }, { status: 401 }) } as const;
  const requested = typeof organizationId === "string" ? organizationId : new URL(request.url).searchParams.get("organizationId");
  const resolved = await resolveOrganizationContext(supabase, user.id, requested);
  if (!resolved.ok) return { error: resolved.response } as const;
  if (!hasOrganizationPermission(resolved.context.role, "manage")) {
    return { error: NextResponse.json({ error: "Manager permission required." }, { status: 403 }) } as const;
  }
  return { supabase, organizationId: resolved.context.organizationId } as const;
}

export async function PATCH(request: Request, context: RouteContext) {
  const parsed = await readJsonBody<Record<string, unknown>>(request, 12000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  const access = await authorize(request, body.organizationId);
  if ("error" in access) return access.error;

  const update: Record<string, unknown> = {};
  if (typeof body.isActive === "boolean") update.is_active = body.isActive;
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 160) {
      return NextResponse.json({ error: "Item name must be 2–160 characters." }, { status: 400 });
    }
    update.name = body.name.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 2000) {
      return NextResponse.json({ error: "Description must be at most 2,000 characters." }, { status: 400 });
    }
    update.description = body.description.trim();
  }
  if (body.itemType !== undefined) {
    if (body.itemType !== "product" && body.itemType !== "service") {
      return NextResponse.json({ error: "Item type must be product or service." }, { status: 400 });
    }
    update.item_type = body.itemType;
  }
  if (body.pricePaise !== undefined) {
    if (!Number.isSafeInteger(body.pricePaise) || Number(body.pricePaise) < 0) {
      return NextResponse.json({ error: "Price must be a non-negative integer in paise." }, { status: 400 });
    }
    update.price_paise = body.pricePaise;
  }
  if (Object.keys(update).length === 0) return NextResponse.json({ error: "No valid item changes supplied." }, { status: 400 });
  update.updated_at = new Date().toISOString();

  const { id } = await context.params;
  const { data, error } = await access.supabase.from("storefront_items").update(update)
    .eq("id", id).eq("organization_id", access.organizationId)
    .select("id,name,description,item_type,price_paise,currency_code,is_active,updated_at").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not update catalog item." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request, context: RouteContext) {
  const access = await authorize(request, null);
  if ("error" in access) return access.error;
  const { id } = await context.params;
  const { data, error } = await access.supabase.from("storefront_items").delete()
    .eq("id", id).eq("organization_id", access.organizationId).select("id").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not remove catalog item." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Catalog item not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
