import test from "node:test";
import assert from "node:assert/strict";
import { parseCapabilitySearchParams } from "../lib/tools/registry/search.mjs";

test("parses bounded endpoint parameters and defaults", () => {
  assert.deepEqual(parseCapabilitySearchParams(new URLSearchParams()), {
    ok: true, query: "", module: "", limit: 20, organizationId: null,
  });
  assert.deepEqual(parseCapabilitySearchParams(new URLSearchParams("q=leads&module=sales&limit=5&organization_id=org-1")), {
    ok: true, query: "leads", module: "sales", limit: 5, organizationId: "org-1",
  });
});

test("rejects duplicate and unknown query parameters", () => {
  for (const value of ["q=a&q=b", "limit=2&limit=3", "debug=true"]) {
    assert.equal(parseCapabilitySearchParams(new URLSearchParams(value)).ok, false);
  }
});

test("rejects non-canonical, non-integer, and out-of-range limits", () => {
  for (const value of ["0", "-1", "1.5", "1e2", " 2", "02", "51", ""]) {
    assert.equal(parseCapabilitySearchParams(new URLSearchParams(`limit=${encodeURIComponent(value)}`)).ok, false);
  }
});

test("rejects oversized fields and blank explicit organization IDs", () => {
  assert.equal(parseCapabilitySearchParams(new URLSearchParams(`q=${"x".repeat(121)}`)).ok, false);
  assert.equal(parseCapabilitySearchParams(new URLSearchParams(`module=${"x".repeat(81)}`)).ok, false);
  assert.equal(parseCapabilitySearchParams(new URLSearchParams("organization_id=%20%20")).ok, false);
  assert.equal(parseCapabilitySearchParams(new URLSearchParams(`organization_id=${"x".repeat(129)}`)).ok, false);
});

test("rejects a missing or incompatible params interface", () => {
  assert.equal(parseCapabilitySearchParams(null).ok, false);
  assert.equal(parseCapabilitySearchParams({ getAll() {} }).ok, false);
});
