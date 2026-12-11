import test from "node:test";
import assert from "node:assert/strict";
import { searchCapabilities } from "../lib/tools/registry/search.mjs";

const registry = {
  records: [
    {
      id: 1, slug: "sales-pipeline", module: "sales", module_title: "Sales",
      engine_id: "crm", title: "Sales Pipeline", description: "Track qualified opportunities",
      risk_tier: "read", requires_approval: false, widget_slug: "pipeline-board",
      tags: ["pipeline", "crm"], input_schema: { type: "object" }, hash_sig: "0123456789abcdef",
    },
    {
      id: 2, slug: "revenue-forecast", module: "finance", module_title: "Finance",
      engine_id: "forecast", title: "Revenue Forecast", description: "Project future revenue",
      risk_tier: "financial", requires_approval: true, widget_slug: "forecast-chart",
      tags: ["revenue", "planning"], input_schema: { type: "object" }, hash_sig: "fedcba9876543210",
    },
    {
      id: 3, slug: "lead-import", module: "sales", module_title: "Sales",
      engine_id: "crm", title: "Lead Import", description: "Import leads into CRM",
      risk_tier: "write", requires_approval: true, widget_slug: "lead-list",
      tags: ["leads", "import"], input_schema: { type: "object" },
    },
  ],
};

test("ranks exact title matches ahead of broader matches", () => {
  const result = searchCapabilities(registry, { query: "Revenue Forecast" });
  assert.equal(result.total, 1);
  assert.equal(result.items[0].slug, "revenue-forecast");
});

test("requires every query term to match somewhere in searchable metadata", () => {
  const result = searchCapabilities(registry, { query: "sales forecast" });
  assert.equal(result.total, 0);
});

test("filters by module slug or module title", () => {
  const result = searchCapabilities(registry, { module: "SALES", limit: 10 });
  assert.deepEqual(result.items.map((item) => item.id), [1, 3]);
  assert.equal(result.total, 2);
});

test("returns total before applying the result limit", () => {
  const result = searchCapabilities(registry, { query: "crm", limit: 1 });
  assert.equal(result.items.length, 1);
  assert.equal(result.total, 2);
});

test("does not expose source integrity markers in search results", () => {
  const result = searchCapabilities(registry, { query: "pipeline" });
  assert.equal("hash_sig" in result.items[0], false);
});

test("supports a bounded browse when query is omitted", () => {
  const result = searchCapabilities(registry, { limit: 2 });
  assert.equal(result.items.length, 2);
  assert.equal(result.total, 3);
});

test("rejects oversized queries and invalid limits", () => {
  assert.throws(() => searchCapabilities(registry, { query: "x".repeat(121) }), /no longer than 120/);
  assert.throws(() => searchCapabilities(registry, { limit: 51 }), /between 1 and 50/);
});
