import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { parseCapabilitySearchParams, searchRepositoryCapabilities } from "@/lib/tools/registry/search.mjs";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401, headers: NO_STORE });
  }

  const parsed = parseCapabilitySearchParams(new URL(request.url).searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  }

  const organization = await resolveOrganizationContext(supabase, user.id, parsed.organizationId);
  if (!organization.ok) {
    organization.response.headers.set("Cache-Control", "no-store");
    return organization.response;
  }

  const limited = await enforceRateLimit({
    key: `capability-search:${user.id}`,
    limit: 60,
    windowSeconds: 60,
  });
  if (limited) {
    limited.headers.set("Cache-Control", "no-store");
    return limited;
  }

  try {
    const result = await searchRepositoryCapabilities({
      query: parsed.query,
      module: parsed.module,
      limit: parsed.limit,
    });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Capability discovery is temporarily unavailable." },
      { status: 503, headers: NO_STORE },
    );
  }
}
