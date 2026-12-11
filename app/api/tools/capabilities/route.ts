import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveOrganizationContext } from "@/lib/auth/organization-context";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { searchRepositoryCapabilities } from "@/lib/tools/registry/search.mjs";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401, headers: NO_STORE });
  }

  const url = new URL(request.url);
  const organization = await resolveOrganizationContext(
    supabase,
    user.id,
    url.searchParams.get("organization_id"),
  );
  if (!organization.ok) return organization.response;

  const limited = await enforceRateLimit({
    key: `capability-search:${user.id}`,
    limit: 60,
    windowSeconds: 60,
  });
  if (limited) return limited;

  const query = url.searchParams.get("q") ?? "";
  const module = url.searchParams.get("module") ?? "";
  const rawLimit = url.searchParams.get("limit");
  const limit = rawLimit === null ? 20 : Number(rawLimit);

  if (query.length > 120 || module.length > 80 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    return NextResponse.json({ error: "Invalid capability search parameters." }, { status: 400, headers: NO_STORE });
  }

  try {
    const result = await searchRepositoryCapabilities({ query, module, limit });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Capability discovery is temporarily unavailable." },
      { status: 503, headers: NO_STORE },
    );
  }
}
