export type EnquiryInput = { slug: string; name: string; contact: string; message: string };
export type EnquiryValidation = { ok: true; value: EnquiryInput } | { ok: false; error: string };
export function validateEnquiryInput(body: Record<string, unknown>): EnquiryValidation {
 const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
 const name = typeof body.name === "string" ? body.name.trim() : "";
 const contact = typeof body.contact === "string" ? body.contact.trim() : "";
 const message = typeof body.message === "string" ? body.message.trim() : "";
 if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 48) return { ok: false, error: "Invalid seller storefront." };
 if (name.length < 2 || name.length > 100) return { ok: false, error: "Name must be 2–100 characters." };
 if (contact.length < 5 || contact.length > 160 || /[\r\n]/.test(contact)) return { ok: false, error: "Enter valid email or phone contact details." };
 if (message.length < 5 || message.length > 2000) return { ok: false, error: "Message must be 5–2,000 characters." };
 return { ok: true, value: { slug, name, contact, message } };
}