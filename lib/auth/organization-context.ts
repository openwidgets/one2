import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export type OrganizationContext = { organizationId: string; role: string };
export type OrganizationContextResult =
  | { ok: true; context: OrganizationContext }
  | { ok: false; response: NextResponse };

/** Resolve organization scope only from authenticated-user membership rows.
 * A caller-supplied organization ID is accepted only when membership proves access.
 */
export async function resolveOrganizationContext(
  supabase: SupabaseClient,
  userId: string,
  requestedOrganizationId?: string | null,
): Promise<OrganizationContextResult> {
  const { data: memberships, error } = await supabase
    .from("organization_members")
    .select("organization_id,role")
    .eq("user_id", userId);

  if (error) return { ok: false, response: NextResponse.json({ error: "Could not verify organization membership." }, { status: 500 }) };
  if (!memberships?.length) return { ok: false, response: NextResponse.json({ error: "Create or join an organization first." }, { status: 400 }) };

  const requested = requestedOrganizationId?.trim();
  if (requested) {
    const membership = memberships.find((item) => item.organization_id === requested);
    if (!membership) return { ok: false, response: NextResponse.json({ error: "You do not have access to this organization." }, { status: 403 }) };
    return { ok: true, context: { organizationId: membership.organization_id, role: membership.role } };
  }
  if (memberships.length !== 1) return { ok: false, response: NextResponse.json({ error: "Multiple organizations found. Organization selection is required." }, { status: 409 }) };
  return { ok: true, context: { organizationId: memberships[0].organization_id, role: memberships[0].role } };
}