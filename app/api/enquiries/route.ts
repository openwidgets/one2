import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { readJsonBody } from "@/lib/security/request-validation";
import { validateEnquiryInput } from "@/lib/security/enquiry-validation";
export const runtime = "nodejs";
export async function POST(request: Request) {
 const ip = request.headers.get("x-real-ip") || "unknown";
 const limited = await enforceRateLimit({ key: `public-enquiry:${ip}`, limit: 5, windowSeconds: 600 });
 if (limited) return limited;
 const parsed = await readJsonBody<Record<string, unknown>>(request, 10000);
 if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
 if (typeof parsed.data.website === "string" && parsed.data.website.trim()) return NextResponse.json({ success: true });
 const validated = validateEnquiryInput(parsed.data);
 if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });
 const { slug, name, contact, message } = validated.value;
 const supabase = await createClient();
 const { data: storefront, error: storeError } = await supabase.from("storefront_profiles").select("organization_id,slug").eq("slug", slug).eq("is_published", true).maybeSingle();
 if (storeError || !storefront) return NextResponse.json({ error: "This seller storefront is unavailable." }, { status: 404 });
 const { error } = await supabase.from("storefront_enquiries").insert({ organization_id: storefront.organization_id, storefront_slug: storefront.slug, buyer_name: name, buyer_contact: contact, message, status: "new" });
 if (error) return NextResponse.json({ error: "Could not send your enquiry right now. Please try again later." }, { status: 503 });
 return NextResponse.json({ success: true, message: "Your enquiry has been sent to the seller." }, { status: 201, headers: { "Cache-Control": "no-store" } });
}