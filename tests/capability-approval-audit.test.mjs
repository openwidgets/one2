import test from "node:test";
import assert from "node:assert/strict";
import {
  canonicalizeJson,
  createApprovalRequest,
  validateCapabilityApproval,
  createAuditRecord,
  verifyAuditChain,
} from "../lib/tools/registry/approval-audit.mjs";

const input = { tenant_id: "org-1", contact_id: "contact-1", amount: 250 };
const expected = {
  workspace_id: "org-1",
  actor_user_id: "requester-1",
  capability_slug: "crm.contact.update",
  risk_tier: "write",
  input,
  now: "2026-12-11T10:00:00.000Z",
};

function approvedArtifact(overrides = {}) {
  const request = createApprovalRequest({
    workspace_id: expected.workspace_id,
    requested_by: expected.actor_user_id,
    capability_slug: expected.capability_slug,
    risk_tier: expected.risk_tier,
    input,
    now: expected.now,
    ttl_ms: 60_000,
    approval_id: "approval-1",
  });
  return {
    ...request,
    status: "approved",
    approved_by: "reviewer-1",
    approved_at: "2026-12-11T10:00:30.000Z",
    ...overrides,
  };
}

test("canonical JSON sorts object keys and rejects unsafe values", () => {
  assert.equal(canonicalizeJson({ z: 1, a: { y: 2, x: 3 } }), '{"a":{"x":3,"y":2},"z":1}');
  assert.throws(() => canonicalizeJson({ value: Number.NaN }), /non-finite/);
  const circular = {};
  circular.self = circular;
  assert.throws(() => canonicalizeJson(circular), /circular/);
  assert.throws(() => canonicalizeJson({ value: undefined }), /undefined/);
});

test("approval is bound to workspace, actor, capability, risk, and canonical input", () => {
  const approval = approvedArtifact();
  const result = validateCapabilityApproval({ ...expected, approval, now: "2026-12-11T10:00:45.000Z" });
  assert.equal(result.valid, true);
  assert.equal(result.approval_id, "approval-1");

  assert.equal(validateCapabilityApproval({
    ...expected, workspace_id: "org-2", approval, now: "2026-12-11T10:00:45.000Z",
  }).code, "approval_workspace_mismatch");
  assert.equal(validateCapabilityApproval({
    ...expected, input: { ...input, amount: 251 }, approval, now: "2026-12-11T10:00:45.000Z",
  }).code, "approval_scope_mismatch");
  assert.equal(validateCapabilityApproval({
    ...expected, actor_user_id: "another-user", approval, now: "2026-12-11T10:00:45.000Z",
  }).code, "approval_scope_mismatch");
  assert.equal(validateCapabilityApproval({
    ...expected, capability_slug: "crm.contact.delete", approval, now: "2026-12-11T10:00:45.000Z",
  }).code, "approval_scope_mismatch");
});

test("approval rejects pending, expired, future, and self-approved decisions", () => {
  const approval = approvedArtifact();
  assert.equal(validateCapabilityApproval({
    ...expected, approval: { ...approval, status: "pending" }, now: "2026-12-11T10:00:45.000Z",
  }).code, "approval_not_approved");
  assert.equal(validateCapabilityApproval({
    ...expected, approval, now: "2026-12-11T10:02:00.000Z",
  }).code, "approval_expired");
  assert.equal(validateCapabilityApproval({
    ...expected, approval, now: "2026-12-11T10:00:20.000Z",
  }).code, "approval_not_yet_effective");
  assert.equal(validateCapabilityApproval({
    ...expected, approval: { ...approval, approved_by: expected.actor_user_id },
    now: "2026-12-11T10:00:45.000Z",
  }).code, "self_approval_forbidden");
});

test("approval artifact scope digest detects tampering", () => {
  const approval = approvedArtifact({ risk_tier: "destructive" });
  assert.equal(validateCapabilityApproval({
    ...expected, approval, now: "2026-12-11T10:00:45.000Z",
  }).code, "approval_scope_mismatch");
});

test("audit records form a verifiable append-only hash chain", () => {
  const first = createAuditRecord({
    sequence: 1,
    event: { type: "approval.requested", workspace_id: "org-1", actor_user_id: "user-1" },
    occurred_at: "2026-12-11T10:00:00.000Z",
  });
  const second = createAuditRecord({
    sequence: 2,
    previous_hash: first.record_sha256,
    event: { type: "approval.approved", workspace_id: "org-1", approval_id: "approval-1" },
    occurred_at: "2026-12-11T10:01:00.000Z",
  });
  assert.equal(Object.isFrozen(first), true);
  assert.deepEqual(verifyAuditChain([first, second]), {
    valid: true, count: 2, head_hash: second.record_sha256,
  });
});

test("audit verification detects payload, order, and link tampering", () => {
  const first = createAuditRecord({ sequence: 1, event: { type: "invoke", outcome: "blocked" } });
  const second = createAuditRecord({
    sequence: 2, previous_hash: first.record_sha256, event: { type: "approval", outcome: "approved" },
  });
  assert.equal(verifyAuditChain([{ ...first, event: { type: "invoke", outcome: "succeeded" } }, second]).code,
    "audit_record_tampered");
  assert.equal(verifyAuditChain([second, first]).code, "audit_chain_link_invalid");
  assert.throws(() => createAuditRecord({ sequence: 2, previous_hash: null, event: { type: "x" } }), /previous hash/);
});
