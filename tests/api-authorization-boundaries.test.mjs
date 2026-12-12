import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const apiRoot = join(projectRoot, "app", "api");
const middleware = readFileSync(join(projectRoot, "middleware.ts"), "utf8");
const read = (path) => readFileSync(join(projectRoot, path), "utf8");

function findRouteFiles(directory = apiRoot) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return findRouteFiles(path);
    return entry.isFile() && entry.name === "route.ts" ? [path] : [];
  });
}

const publicRoutes = new Set([
  "app/api/health/route.ts",
  "app/api/discovery/route.ts",
  "app/api/enquiries/route.ts",
  "app/api/orders/route.ts",
  "app/api/orders/track/route.ts",
]);

const allRoutes = findRouteFiles().map((path) => relative(projectRoot, path).replaceAll("\\", "/"));
const protectedRoutes = allRoutes.filter((path) => !publicRoutes.has(path));

test("every API route is classified as protected or an explicit public exception", () => {
  assert.equal(allRoutes.length, 16);
  assert.equal(publicRoutes.size, 5);
  assert.equal(protectedRoutes.length, 11);
});

test("every protected API route authenticates the Supabase user", () => {
  for (const path of protectedRoutes) {
    const source = read(path);
    assert.match(source, /auth\.getUser\(\)|async function authorize\(/, path);
  }
});

test("every protected business API resolves tenant scope from verified membership", () => {
  const workspaceRoute = "app/api/workspaces/route.ts";
  for (const path of protectedRoutes.filter((path) => path !== workspaceRoute)) {
    const source = read(path);
    assert.match(source, /resolveOrganizationContext|async function authorize\(/, path);
  }
  const workspaces = read(workspaceRoute);
  assert.match(workspaces, /from\("organization_members"\)/);
  assert.match(workspaces, /\.eq\("user_id", user\.id\)/);
});

test("public API exceptions remain limited to discovery and buyer-facing flows", () => {
  for (const path of publicRoutes) {
    const source = read(path);
    assert.match(source, /export async function (GET|POST)/, path);
  }
});

test("cookie-authenticated API mutations reject missing and foreign origins", () => {
  assert.match(middleware, /if \(!origin\)/);
  assert.match(middleware, /Origin header required/);
  assert.match(middleware, /new URL\(origin\)\.origin !== request\.nextUrl\.origin/);
  assert.match(middleware, /Bearer/);
});

test("organization write APIs require manager-level permission", () => {
  const writeRoutes = [
    "app/api/enquiries/inbox/route.ts",
    "app/api/enquiries/inbox/[id]/route.ts",
    "app/api/orders/inbox/route.ts",
    "app/api/orders/inbox/[id]/delivery/route.ts",
    "app/api/storefront/route.ts",
    "app/api/storefront/items/route.ts",
    "app/api/storefront/items/[id]/route.ts",
  ];
  for (const path of writeRoutes) {
    const source = read(path);
    assert.match(source, /hasOrganizationPermission/, path);
    assert.match(source, /"manage"/, path);
  }
});
