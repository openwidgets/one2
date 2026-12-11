import test from "node:test";
import assert from "node:assert/strict";
import { validateRegistryText } from "../scripts/validate-capability-registry.mjs";

const valid = (overrides = {}) => ({
  id: 1,
  slug: "module.engine.action",
  module: "module",
  module_title: "Module",
  engine_id: "engine",
  title: "Action",
  description: "Read an action.",
  risk_tier: "read",
  requires_approval: false,
  widget_slug: "pipeline-kanban-board",
  tags: ["module", "read"],
  hash_sig: "0123456789abcdef",
  input_schema: { type: "object", properties: {} },
  ...overrides,
});

test("accepts a valid registry record and exact widget mapping", () => {
  const result = validateRegistryText(JSON.stringify(valid()), {
    expectedCount: 1,
    widgetMap: {
      "pipeline-kanban-board": {
        status: "implemented",
        component: "app/ui/widgets/pipeline-kanban-board.tsx",
      },
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.recordCount, 1);
  assert.equal(result.uniqueSlugCount, 1);
  assert.equal(result.widgetSlugCount, 1);
});

test("rejects duplicate slugs and IDs", () => {
  const row = valid();
  const result = validateRegistryText([row, { ...row, title: "Duplicate" }].map(JSON.stringify).join("\n"), {
    expectedCount: 2,
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("duplicate slug")));
  assert.ok(result.errors.some((error) => error.includes("duplicate id")));
});

test("rejects unknown risk tiers and malformed input schemas", () => {
  const result = validateRegistryText(JSON.stringify(valid({
    risk_tier: "admin",
    input_schema: [],
  })), { expectedCount: 1 });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("unsupported risk_tier")));
  assert.ok(result.errors.some((error) => error.includes("input_schema")));
});

test("requires an explicit mapping for every registry widget slug", () => {
  const result = validateRegistryText(JSON.stringify(valid()), {
    expectedCount: 1,
    widgetMap: {},
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("missing from the widget map")));
});

test("accepts pending widget mappings without pretending they are implemented", () => {
  const result = validateRegistryText(JSON.stringify(valid()), {
    expectedCount: 1,
    widgetMap: {
      "pipeline-kanban-board": {
        status: "pending",
        reason: "Needs a port.",
      },
    },
  });
  assert.equal(result.ok, true);
});
