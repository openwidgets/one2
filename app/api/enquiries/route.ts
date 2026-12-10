import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limited = await enforceRateLimit({ key: `public-enquiry:${ip}`, limit: 5, windowSeconds: 600 });
  if (limited) return limited;

  const parsed = await readJsonBody<Record<string, unknown>>(request, 10000);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const body = parsed.data;
  // Honeypot: silently accept bot submissions without storing them.
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ success: true });

  const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 48) return NextResponse.json({ error: "Invalid seller storefront." }, { status: 400 });
  if (name.length < 2 || name.length > 100) return NextResponse.json({ error: "Name must be 2–100 characters." }, { status: 400 });
  if (contact.length < 5 || contact.length > 160) return NextResponse.json({ error: "Enter an email address or phone number so the seller can reply." }, { status: 400 });
  if (message.length < 5 || message.length > 2000) return NextResponse.json({ error: "Message must be 5–2,000 characters." }, { status: 400 });
  if (/[\r\n]/.test(contact)) return NextResponse.json({ error: "Contact details are invalid." }, { status: 400 });

  const supabase = await createClient();
  const { data: storefront, error: storeError } = await supabase.from("storefront_profiles")
    .select("organization_id,slug").eq("slug", slug).eq("is_published", true).maybeSingle();
  if (storeError || !storefront) return NextResponse.json({ error: "This seller storefront is unavailable." }, { status: 404 });

  const { error } = await supabase.from("storefront_enquiries").insert({
    organization_id: storefront.organization_id,
    storefront_slug: storefront.slug,
    buyer_name: name,
    buyer_contact: contact,
    message,
    status: "new",
  });
  if (error) return NextResponse.json({ error: "Could not send your enquiry right now. Please try again later." }, { status: 503 });
  return NextResponse.json({ success: true, message: "Your enquiry has been sent to the seller." }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
