import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0062_one2_storefront_orders.sql", import.meta.url), "utf8");
const route = readFileSync(new URL("../app/api/orders/route.ts", import.meta.url), "utf8");
const rpc = readFileSync(new URL("../supabase/migrations/0062_one2_storefront_orders.sql", import.meta.url), "utf8");

test("order schema separates order state from payment state and records item snapshots", () => {
  assert.match(migration, /order_status text not null default 'received'/);
  assert.match(migration, /payment_status text not null default 'unpaid'/);
  assert.match(migration, /item_name text not null/);
  assert.match(migration, /unit_price_paise bigint not null/);
});

test("order creation is atomic and derives price and tenant from active published catalog", () => {
  assert.match(rpc, /security definer[\s\S]*set search_path = ''/i);
  assert.match(rpc, /p\.is_published = true/);
  assert.match(rpc, /i\.organization_id = v_store\.organization_id/);
  assert.match(rpc, /i\.is_active = true/);
  assert.match(rpc, /i\.price_paise/);
});

test("public order API validates input, rate limits and calls the database function", () => {
  assert.match(route, /enforceRateLimit/);
  assert.match(route, /readJsonBody/);
  assert.match(route, /one2_create_storefront_order/);
  assert.match(route, /Payment has not been collected/);
  assert.ok(route.includes(String.raw`/[\\r\\n]/.test(contact)`) === false);
  assert.ok(route.includes(String.raw`/[\r\n]/.test(contact)`));
});

test("buyer order form locks submitted details until the request finishes", () => {
  const form = readFileSync(new URL("../components/storefront/order-form.tsx", import.meta.url), "utf8");
  assert.match(form, /if \(busy\) return/);
  assert.equal((form.match(/disabled=\{busy\}/g) || []).length, 3);
  assert.match(form, /disabled=\{busy \|\| !selected\.length\}/);
});
