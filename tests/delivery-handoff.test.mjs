import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0065_one2_delivery_handoff.sql", import.meta.url), "utf8");
const route = readFileSync(new URL("../app/api/orders/inbox/[id]/delivery/route.ts", import.meta.url), "utf8");
const detailRoute = readFileSync(new URL("../app/api/orders/inbox/[id]/route.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/orders/[id]/page.tsx", import.meta.url), "utf8");
const sharedStatuses = readFileSync(new URL("../lib/orders/delivery-status.ts", import.meta.url), "utf8");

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
  assert.match(route, /canTransitionDeliveryStatus/);
  assert.match(route, /isDeliveryStatus/);
  assert.match(page, /getAvailableDeliveryStatuses/);
  assert.match(page, /response\.status === 409\) await load\(\)/);
  assert.match(sharedStatuses, /assigned: \["picked_up", "cancelled"\]/);
  assert.match(sharedStatuses, /picked_up: \["in_transit", "failed", "cancelled"\]/);
  assert.match(sharedStatuses, /in_transit: \["delivered", "failed"\]/);
  assert.match(sharedStatuses, /failed: \["in_transit", "cancelled"\]/);
  assert.match(sharedStatuses, /delivered: \[\]/);
  assert.match(sharedStatuses, /cancelled: \[\]/);
  assert.match(route, /Delivery cannot be assigned to a rejected or cancelled order/);
  assert.doesNotMatch(route, /payment_status\s*:/);
  assert.match(page, /Payment:/);
});

test("order detail reads delivery assignment within the verified organization", () => {
  assert.match(detailRoute, /storefront_order_deliveries/);
  assert.match(detailRoute, /storefront_delivery_events/);
  assert.match(detailRoute, /\.eq\("organization_id", resolved\.context\.organizationId\)/);
});

test("seller order detail ignores superseded load responses", () => {
  assert.match(page, /const loadRequestId = useRef\(0\)/);
  assert.match(page, /const requestId = \+\+loadRequestId\.current/);
  assert.match(page, /requestId !== loadRequestId\.current/);
  assert.match(page, /requestId === loadRequestId\.current/);
});

test("delivery saves ignore responses from a previous workspace", () => {
  assert.match(page, /const saveRequestId = useRef\(0\)/);
  assert.match(page, /const requestId = \+\+saveRequestId\.current/);
  assert.match(page, /const requestOrganizationId = organizationId/);
  assert.match(page, /requestOrganizationId !== organizationId/);
  assert.match(page, /saveRequestId\.current \+= 1/);
});

test("delivery handoff fields remain locked while a save is in progress", () => {
  assert.equal((page.match(/disabled=\{savingDelivery\}/g) || []).length, 5);
  assert.match(page, /savingDelivery \? "Saving…"/);
});

test("seller order detail reads are scoped to the selected workspace", () => {
  assert.match(page, /organizationId=\$\{encodeURIComponent\(organizationId\)\}/);
  assert.match(detailRoute, /searchParams\.get\("organizationId"\)/);
});

test("seller detail page uses the shared delivery transition helper", () => {
  assert.match(page, /getAvailableDeliveryStatuses\(delivery\.delivery_status\)/);
  assert.doesNotMatch(page, /const deliveryTransitions:/);
});

test("delivery API relies on the shared transition rules", () => {
  assert.match(route, /canTransitionDeliveryStatus\(existing\.delivery_status, status\)/);
  assert.doesNotMatch(route, /const transitions:/);
  assert.match(sharedStatuses, /export function canTransitionDeliveryStatus/);
});
