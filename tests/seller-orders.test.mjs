import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0063_one2_seller_order_workflow.sql", import.meta.url), "utf8");
const route = readFileSync(new URL("../app/api/orders/inbox/route.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/orders/page.tsx", import.meta.url), "utf8");

test("seller status updates are granted only with a manager RLS policy", () => {
  assert.match(migration, /grant update \(order_status, updated_at\)/i);
  assert.match(migration, /has_org_role\(organization_id, array\['owner','admin','manager'\]\)/i);
});

test("seller order API scopes reads and writes to verified organization membership", () => {
  assert.match(route, /resolveOrganizationContext/);
  assert.match(route, /\.eq\("organization_id", resolved\.context\.organizationId\)/);
  assert.match(route, /hasOrganizationPermission\(resolved\.context\.role, "manage"\)/);
});

test("seller order workflow prevents invalid transitions and does not update payment status", () => {
  assert.match(route, /transitions\[current\.order_status\]/);
  assert.match(route, /\.eq\("order_status", current\.order_status\)/);
  assert.doesNotMatch(route, /payment_status\s*:/);
  assert.match(page, /Payment:/);
  assert.match(page, /response\.status === 409\) await load\(\)/);
});

test("seller order refresh keeps the current list visible while loading", () => {
  assert.match(page, /const \[refreshing, setRefreshing\] = useState\(false\)/);
  assert.match(page, /const loadedOrganizationId = useRef<string \| null>\(null\)/);
  assert.match(page, /loadedOrganizationId\.current === organizationId/);
  assert.match(page, /setOrders\(\[\]\); setLoading\(true\)/);
  assert.match(page, /disabled=\{refreshing\}/);
  assert.match(page, /Refreshing…/);
});

test("seller order list ignores responses from superseded workspace loads", () => {
  assert.match(page, /const loadRequestId = useRef\(0\)/);
  assert.match(page, /const requestId = \+\+loadRequestId\.current/);
  assert.match(page, /requestId !== loadRequestId\.current/);
  assert.match(page, /requestId === loadRequestId\.current/);
});

test("seller status updates ignore responses from a previous workspace", () => {
  assert.match(page, /const statusRequestId = useRef\(0\)/);
  assert.match(page, /const requestId = \+\+statusRequestId\.current/);
  assert.match(page, /const requestOrganizationId = organizationId/);
  assert.match(page, /requestOrganizationId !== organizationId/);
  assert.match(page, /statusRequestId\.current \+= 1/);
});

test("seller order list reads are scoped to the selected workspace", () => {
  assert.match(page, /api\/orders\/inbox\?organizationId=\$\{encodeURIComponent\(organizationId\)\}/);
  assert.match(route, /searchParams\.get\("organizationId"\)/);
});
