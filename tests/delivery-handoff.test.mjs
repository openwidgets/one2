import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0065_one2_delivery_handoff.sql", import.meta.url), "utf8");
const route = readFileSync(new URL("../app/api/orders/inbox/[id]/delivery/route.ts", import.meta.url), "utf8");
const detailRoute = readFileSync(new URL("../app/api/orders/inbox/[id]/route.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/orders/[id]/page.tsx", import.meta.url), "utf8");

test("delivery data is tenant-scoped and manager-written", () => {
  assert.match(migration, /force row level security/i);
  assert.match(migration, /has_org_role\(organization_id, array\['owner','admin','manager'\]\)/i);
  assert.match(migration, /exists \([\s\S]*storefront_orders[\s\S]*o\.organization_id = storefront_order_deliveries\.organization_id/i);
  assert.match(route, /resolveOrganizationContext/);
  assert.match(route, /hasOrganizationPermission\(resolved\.context\.role, "manage"\)/);
});

test("delivery event log is trigger-written and append-only to clients", () => {
  assert.match(migration, /revoke all on public\.storefront_delivery_events from anon, authenticated/i);
  assert.match(migration, /after insert on public\.storefront_order_deliveries/i);
  assert.match(migration, /after update on public\.storefront_order_deliveries/i);
  assert.match(migration, /security definer[\s\S]*set search_path = ''/i);
});

test("delivery status is separate from payment and validates transitions", () => {
  assert.match(route, /const transitions/);
  assert.match(route, /Delivery cannot be assigned to a rejected or cancelled order/);
  assert.doesNotMatch(route, /payment_status\s*:/);
  assert.match(page, /Payment:/);
});

test("order detail reads delivery assignment within the verified organization", () => {
  assert.match(detailRoute, /storefront_order_deliveries/);
  assert.match(detailRoute, /storefront_delivery_events/);
  assert.match(detailRoute, /\.eq\("organization_id", resolved\.context\.organizationId\)/);
});
