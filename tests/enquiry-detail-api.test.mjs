import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../app/api/enquiries/inbox/[id]/route.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/0061_one2_enquiry_seller_notes.sql", import.meta.url), "utf8");

test("enquiry detail reads are authenticated and organization-scoped", () => {
  assert.match(route, /auth\.getUser\(\)/);
  assert.match(route, /resolveOrganizationContext/);
  assert.match(route, /\.eq\("organization_id", resolved\.context\.organizationId\)/);
});

test("seller follow-up updates require manager permission and validate note size", () => {
  assert.match(route, /hasOrganizationPermission\(resolved\.context\.role, "manage"\)/);
  assert.match(route, /body\.sellerNote\.length > 4000/);
  assert.match(route, /update\.seller_note = body\.sellerNote\.trim\(\)/);
});

test("seller note migration keeps notes private and grants only authenticated update", () => {
  assert.match(migration, /seller_note text not null default ''/);
  assert.match(migration, /grant update \(seller_note\) on public\.storefront_enquiries to authenticated/i);
  assert.match(migration, /not shared with the buyer/i);
});
