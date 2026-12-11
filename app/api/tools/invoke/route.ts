import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { loadCapabilityRegistry } from "@/lib/tools/registry/loader.mjs";
import { dispatchCapabilityInvocation } from "@/lib/tools/registry/dispatcher.mjs";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 64 * 1024;

function responseFor(result: Awaited<ReturnType<typeof dispatchCapabilityInvocation>>) {
  if (result.status === "validated" || result.status === "succeeded") {
    return NextResponse.json(result, { status: 200, headers: NO_STORE });
  }
  const status = result.code === "capability_not_found" ? 404
    : result.code === "permission_denied" ? 403
    : result.code === "handler_unavailable" ? 503
    : result.code === "approval_required" ? 409
    : result.code === "registry_unavailable" ? 503
    : 400;
  return NextResponse.json({ error: result.message, code: result.code }, { status, headers: NO_STORE });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401, headers: NO_STORE });
  }

  const limited = await enforceRateLimit({
    key: `capability-invoke:${user.id}`,
    limit: 10,
    windowSeconds: 60,
  });
  if (limited) {
    limited.headers.set("Cache-Control", "no-store");
    return limited;
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_BODY_BYTES)) {
    return NextResponse.json({ error: "Request body exceeds 64 KiB." }, { status: 413, headers: NO_STORE });
  }

  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: NO_STORE });
  }
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body exceeds 64 KiB." }, { status: 413, headers: NO_STORE });
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400, headers: NO_STORE });
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !["capability_slug", "input", "dry_run", "organization_id"].includes(key)) ||
      typeof body.capability_slug !== "string" || body.capability_slug.length > 200 ||
      (body.dry_run !== undefined && typeof body.dry_run !== "boolean") ||
      (body.organization_id !== undefined && (typeof body.organization_id !== "string" || !body.organization_id.trim() || body.organization_id.length > 128))) {
    return NextResponse.json({ error: "Invalid capability invocation." }, { status: 400, headers: NO_STORE });
  }

  const organization = await resolveOrganizationContext(supabase, user.id, body.organization_id ?? null);
  if (!organization.ok) {
    organization.response.headers.set("Cache-Control", "no-store");
    return organization.response;
  }

  try {
    const registry = await loadCapabilityRegistry();
    const result = await dispatchCapabilityInvocation({
      registry,
      invocation: {
        capability_slug: body.capability_slug,
        input: body.input,
        dry_run: body.dry_run,
      },
      context: {
        workspace_id: organization.context.organizationId,
        actor_user_id: user.id,
        request_id: randomUUID(),
        // Membership permits validation only. No role is granted execution rights
        // until a separate permission and approval model is implemented.
        permissions: ["capabilities:dry_run"],
      },
      // Deliberately empty: catalog metadata never becomes an executable handler.
      handlers: Object.create(null),
    });
    return responseFor(result);
  } catch {
    return NextResponse.json(
      { error: "Capability runtime is temporarily unavailable." },
      { status: 503, headers: NO_STORE },
    );
  }
}
