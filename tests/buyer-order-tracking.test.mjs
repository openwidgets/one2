import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0066_one2_buyer_order_tracking.sql", import.meta.url), "utf8");
const createRoute = readFileSync(new URL("../app/api/orders/route.ts", import.meta.url), "utf8");
const trackRoute = readFileSync(new URL("../app/api/orders/track/route.ts", import.meta.url), "utf8");
const form = readFileSync(new URL("../components/storefront/order-form.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../components/storefront/order-tracking.tsx", import.meta.url), "utf8");
const trackingPage = readFileSync(new URL("../app/track-order/[id]/page.tsx", import.meta.url), "utf8");

test("buyer tracking issues a random token and stores only its digest", () => {
  assert.match(createRoute, /randomUUID/);
  assert.match(migration, /buyer_tracking_token_hash = md5\(p_tracking_token::text\)/);
  assert.doesNotMatch(migration, /buyer_tracking_token uuid/i);
});

test("public tracking requires matching order and token and is rate limited", () => {
  assert.match(migration, /o\.id=p_order_id[\s\S]*o\.buyer_tracking_token_hash=md5\(p_tracking_token::text\)/);
  assert.match(migration, /revoke all on function public\.one2_get_buyer_order_tracking\(uuid,uuid\) from public/i);
  assert.match(trackRoute, /one2_get_buyer_order_tracking/);
  assert.match(trackRoute, /enforceRateLimit/);
  assert.match(trackRoute, /Cache-Control.*no-store/);
  assert.match(trackingPage, /referrer: "no-referrer"/);
  assert.match(trackingPage, /robots: \{ index: false, follow: false, noarchive: true \}/);
});

test("buyer view separates order, payment and delivery states without exposing buyer contact", () => {
  assert.match(migration, /'paymentStatus',o\.payment_status/);
  assert.match(migration, /'deliveryEvents'/);
  assert.doesNotMatch(migration, /'buyerContact'|'organizationId'/);
  assert.match(page, /Payment:/);
  assert.match(page, /Delivery/);
  assert.match(page, /useRef<string \| null>\(null\)/);
  assert.match(page, /window\.history\.replaceState/);
  assert.match(page, /!url\.username && !url\.password/);
  assert.match(page, /Refresh status/);
  assert.match(page, /setRefreshKey\(\(current\) => current \+ 1\)/);
  assert.match(page, /cache: "no-store"/);
  assert.match(page, /Showing the last loaded status/);
});

test("order confirmation gives the buyer a private tracking link", () => {
  assert.match(createRoute, /trackingToken/);
  assert.match(form, /trackingToken/);
  assert.match(form, /track-order/);
});

test("buyer tracking clears the previous order and token when the target changes", () => {
  assert.match(page, /const previousOrderIdRef = useRef\(orderId\)/);
  assert.match(page, /const orderChanged = previousOrderIdRef\.current !== orderId/);
  assert.match(page, /previousOrderIdRef\.current = orderId/);
  assert.match(page, /tokenRef\.current = null/);
  assert.match(page, /setData\(null\)/);
});

test("every tracking API response, including errors and rate limits, is private and non-cacheable", () => {
  const responseHelper = createRoute.match(/function trackingResponse[\s\S]*?\n}\n/);
  assert.ok(responseHelper, "tracking responses use a shared header helper");
  assert.match(responseHelper[0], /Cache-Control.*no-store/);
  assert.match(responseHelper[0], /Referrer-Policy.*no-referrer/);
  assert.match(createRoute, /if \(limited\) \{[\s\S]*limited\.headers\.set\("Cache-Control"/);
  assert.match(createRoute, /return trackingResponse\(data as Record<string, unknown>\)/);
});

test("public tracking endpoint marks success, errors and rate limits as private", () => {
  assert.match(trackRoute, /function trackingResponse/);
  assert.match(trackRoute, /Cache-Control.*no-store/);
  assert.match(trackRoute, /Referrer-Policy.*no-referrer/);
  assert.match(trackRoute, /if \(limited\) \{[\s\S]*limited\.headers\.set\("Referrer-Policy"/);
  assert.match(trackRoute, /return trackingResponse\(data as Record<string, unknown>\)/);
});
