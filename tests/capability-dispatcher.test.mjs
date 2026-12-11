import test from "node:test";
import assert from "node:assert/strict";
import { dispatchCapabilityInvocation } from "../lib/tools/registry/dispatcher.mjs";

const record = {
  slug: "sample.read",
  risk_tier: "read",
  requires_approval: false,
  input_schema: {
    type: "object",
    required: ["tenant_id", "entity_id"],
    properties: {
      tenant_id: { type: "string" },
      entity_id: { type: "string", minLength: 1 },
    },
    additionalProperties: false,
  },
};
const registry = { bySlug: { [record.slug]: record } };
const context = {
  workspace_id: "org-trusted",
  actor_user_id: "user-1",
  request_id: "request-1",
  permissions: ["capabilities:dry_run", "capabilities:execute:read"],
};
const invocation = { capability_slug: record.slug, input: { entity_id: "entity-1" } };

test("dry run validates trusted tenant input and declares no side effects", async () => {
  let called = false;
  const result = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: true }, context,
    handlers: { [record.slug]: () => { called = true; return {}; } },
  });
  assert.equal(result.status, "validated");
  assert.equal(result.side_effects, false);
  assert.equal(called, false);
});

test("rejects caller-supplied tenant spoofing", async () => {
  const result = await dispatchCapabilityInvocation({
    registry,
    invocation: { ...invocation, input: { ...invocation.input, tenant_id: "org-attacker" }, dry_run: true },
    context,
  });
  assert.equal(result.status, "rejected");
  assert.equal(result.code, "invalid_input");
});

test("requires explicit per-risk permission and an exact slug handler", async () => {
  const noPermission = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false },
    context: { ...context, permissions: [] },
    handlers: { [record.slug]: async () => ({ ok: true }) },
  });
  assert.equal(noPermission.code, "permission_denied");

  const noHandler = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false }, context,
    handlers: { "another.capability": async () => ({ ok: true }) },
  });
  assert.equal(noHandler.code, "handler_unavailable");
});

test("executes only an explicitly registered handler and returns bounded JSON output", async () => {
  const result = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false }, context,
    handlers: { [record.slug]: async (input, handlerContext) => ({
      tenant_id: input.tenant_id, actor: handlerContext.actor_user_id, ok: true,
    }) },
  });
  assert.equal(result.status, "succeeded");
  assert.equal(result.output.tenant_id, "org-trusted");
  assert.equal(result.output.actor, "user-1");
});

test("blocks non-read risk tiers pending approval workflow", async () => {
  const writeRecord = { ...record, risk_tier: "write", requires_approval: false };
  const result = await dispatchCapabilityInvocation({
    registry: { bySlug: { [writeRecord.slug]: writeRecord } },
    invocation: { ...invocation, dry_run: false }, context,
    handlers: { [record.slug]: async () => ({ dispatched: true }) },
  });
  assert.equal(result.code, "approval_required");
});

test("times out handlers and aborts their cooperative signal", async () => {
  let aborted = false;
  const result = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false }, context, timeoutMs: 100,
    handlers: { [record.slug]: (_input, _context, signal) => new Promise((resolve) => {
      signal.addEventListener("abort", () => { aborted = true; resolve({ late: true }); }, { once: true });
    }) },
  });
  assert.equal(result.status, "failed");
  assert.equal(result.code, "execution_timeout");
  assert.equal(aborted, true);
});

test("does not expose handler exceptions or accept non-object output", async () => {
  const failed = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false }, context,
    handlers: { [record.slug]: async () => { throw new Error("private provider secret"); } },
  });
  assert.equal(failed.code, "handler_failed");
  assert.equal(failed.message.includes("private provider secret"), false);

  const invalid = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false }, context,
    handlers: { [record.slug]: async () => "not-an-object" },
  });
  assert.equal(invalid.code, "handler_failed");

  const disguised = await dispatchCapabilityInvocation({
    registry, invocation: { ...invocation, dry_run: false }, context,
    handlers: { [record.slug]: async () => ({ toJSON: () => "not-an-object" }) },
  });
  assert.equal(disguised.code, "handler_failed");
});
