import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const middleware = read("../middleware.ts");

const protectedRoutes = [
  "../app/api/workspaces/route.ts",
  "../app/api/enquiries/inbox/route.ts",
  "../app/api/enquiries/inbox/[id]/route.ts",
  "../app/api/orders/inbox/route.ts",
  "../app/api/orders/inbox/[id]/route.ts",
  "../app/api/orders/inbox/[id]/delivery/route.ts",
  "../app/api/storefront/route.ts",
  "../app/api/storefront/items/route.ts",
  "../app/api/storefront/items/[id]/route.ts",
  "../app/api/tools/capabilities/route.ts",
  "../app/api/tools/invoke/route.ts",
];

const publicRoutes = [
  "../app/api/health/route.ts",
  "../app/api/discovery/route.ts",
  "../app/api/enquiries/route.ts",
  "../app/api/orders/route.ts",
  "../app/api/orders/track/route.ts",
];

test("every protected API route authenticates the Supabase user", () => {
  for (const path of protectedRoutes) {
    const source = read(path);
    assert.match(source, /auth\.getUser\(\)|async function authorize\(/, path);
  }
});

test("seller and capability APIs resolve tenant scope from verified membership", () => {
  for (const path of protectedRoutes.filter((path) => !path.endsWith("/workspaces/route.ts"))) {
    const source = read(path);
    assert.match(source, /resolveOrganizationContext|async function authorize\(/, path);
  }
  const workspaces = read("../app/api/workspaces/route.ts");
  assert.match(workspaces, /from\("organization_members"\)/);
  assert.match(workspaces, /\.eq\("user_id", user\.id\)/);
});

test("public API exceptions remain explicitly limited to discovery and buyer-facing flows", () => {
  assert.equal(publicRoutes.length, 5);
  for (const path of publicRoutes) {
    const source = read(path);
    assert.match(source, /export async function (GET|POST)/, path);
  }
});

test("cookie-authenticated API mutations reject missing, malformed and foreign origins", () => {
  assert.match(middleware, /if \(!origin\)/);
  assert.match(middleware, /Origin header required/);
  assert.match(middleware, /new URL\(origin\)\.origin !== request\.nextUrl\.origin/);
  assert.match(middleware, /Bearer\\\\s\+/);
});

test("organization write APIs require manager-level permission", () => {
  const writeRoutes = [
    "../app/api/enquiries/inbox/route.ts",
    "../app/api/enquiries/inbox/[id]/route.ts",
    "../app/api/orders/inbox/route.ts",
    "../app/api/orders/inbox/[id]/delivery/route.ts",
    "../app/api/storefront/route.ts",
    "../app/api/storefront/items/route.ts",
    "../app/api/storefront/items/[id]/route.ts",
  ];
  for (const path of writeRoutes) {
    const source = read(path);
    assert.match(source, /hasOrganizationPermission|hasOrganizationPermission\(/, path);
    assert.match(source, /"manage"/, path);
  }
});
