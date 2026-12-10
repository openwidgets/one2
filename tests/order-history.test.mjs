import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0064_one2_order_event_history.sql", import.meta.url), "utf8");
const route = readFileSync(new URL("../app/api/orders/inbox/[id]/route.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/orders/[id]/page.tsx", import.meta.url), "utf8");

test("order event history is append-only to clients and read-scoped by organization", () => {
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on public\.storefront_order_events from anon, authenticated/i);
  assert.match(migration, /has_org_role\(organization_id, array\['owner','admin','manager','member'\]\)/i);
});

test("database trigger records order receipt and subsequent status changes", () => {
  assert.match(migration, /after insert on public\.storefront_orders/i);
  assert.match(migration, /after update of order_status on public\.storefront_orders/i);
  assert.match(migration, /security definer[\s\S]*set search_path = ''/i);
});

test("order detail endpoint checks membership and tenant scope for order and events", () => {
  assert.match(route, /resolveOrganizationContext/);
  assert.match(route, /\.eq\("organization_id", resolved\.context\.organizationId\)/);
  assert.match(route, /storefront_order_events/);
});

test("seller detail page includes buyer contact, item snapshots, timeline and print action", () => {
  assert.match(page, /Buyer details/);
  assert.match(page, /Order items/);
  assert.match(page, /Order history/);
  assert.match(page, /window\.print\(\)/);
});
