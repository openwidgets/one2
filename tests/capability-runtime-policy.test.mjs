import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCapabilityRisk, prepareCapabilityInput } from "../lib/tools/registry/runtime-policy.mjs";

const record = {
  risk_tier: "read",
  requires_approval: false,
  input_schema: {
    type: "object",
    required: ["tenant_id", "entity_id"],
    properties: {
      tenant_id: { type: "string" },
      entity_id: { type: "string", minLength: 1 },
      count: { type: "integer", minimum: 1, maximum: 10 },
    },
    additionalProperties: false,
  },
};

test("injects tenant identity from trusted server context", () => {
  const result = prepareCapabilityInput(record, { entity_id: "entity-1" }, "org-trusted");
  assert.deepEqual(result, { entity_id: "entity-1", tenant_id: "org-trusted" });
  assert.equal(Object.isFrozen(result), true);
});

test("rejects a caller-supplied tenant that differs from trusted context", () => {
  assert.throws(
    () => prepareCapabilityInput(record, { tenant_id: "org-attacker", entity_id: "entity-1" }, "org-trusted"),
    /does not match the authenticated workspace/,
  );
});

test("validates required fields, declared types, bounds, and unknown fields", () => {
  assert.throws(() => prepareCapabilityInput(record, {}, "org-1"), /missing required field 'entity_id'/);
  assert.throws(() => prepareCapabilityInput(record, { entity_id: 7 }, "org-1"), /invalid type/);
  assert.throws(() => prepareCapabilityInput(record, { entity_id: "x", count: 11 }, "org-1"), /exceeds its maximum/);
  assert.throws(() => prepareCapabilityInput(record, { entity_id: "x", injected: true }, "org-1"), /unknown field/);
});

test("rejects undeclared fields unless the schema explicitly permits additional properties", () => {
  assert.throws(
    () => prepareCapabilityInput(record, { entity_id: "x", extra: true }, "org-1"),
    /unknown field/,
  );
});

test("rejects malformed schemas and untrusted tenant context", () => {
  assert.throws(() => prepareCapabilityInput({ input_schema: { type: "object" } }, {}, "org-1"), /tenant boundary/);
  assert.throws(() => prepareCapabilityInput(record, { entity_id: "x" }, ""), /trusted tenant ID/);
});

test("read-only execution is policy-eligible; all elevated tiers require approval", () => {
  const read = evaluateCapabilityRisk({ risk_tier: "read", requires_approval: false });
  assert.equal(read.requiresApproval, false);
  assert.equal(read.executionAllowed, true);
  for (const risk_tier of ["write", "external_comms", "financial", "destructive"]) {
    const policy = evaluateCapabilityRisk({ risk_tier, requires_approval: false });
    assert.equal(policy.requiresApproval, true);
    assert.equal(policy.executionAllowed, false);
  }
  const approvalRead = evaluateCapabilityRisk({ risk_tier: "read", requires_approval: true });
  assert.equal(approvalRead.requiresApproval, true);
  assert.equal(approvalRead.executionAllowed, false);
});
