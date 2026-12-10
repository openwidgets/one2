import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../app/api/storefront/items/[id]/route.ts", import.meta.url), "utf8");

test("catalog item mutation endpoints require authenticated organization manager access", () => {
  assert.match(route, /auth\.getUser\(\)/);
  assert.match(route, /resolveOrganizationContext/);
  assert.match(route, /hasOrganizationPermission\([^,]+, "manage"\)/);
});

test("catalog item updates and deletes are scoped to the resolved organization", () => {
  assert.match(route, /\.eq\("organization_id", access\.organizationId\)/g);
  assert.match(route, /export async function PATCH/);
  assert.match(route, /export async function DELETE/);
});

test("catalog item update validates supported fields and integer paise pricing", () => {
  assert.match(route, /Number\.isSafeInteger\(body\.pricePaise\)/);
  assert.match(route, /body\.itemType !== "product" && body\.itemType !== "service"/);
  assert.match(route, /name\.trim\(\)\.length < 2/);
});
