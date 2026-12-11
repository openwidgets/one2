import { createHash, randomUUID } from "node:crypto";

const SHA256_PATTERN = /^[a-f0-9]{64}$/;

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function canonicalValue(value, seen = new Set()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Canonical JSON cannot contain non-finite numbers.");
    return value;
  }
  if (typeof value !== "object") throw new TypeError("Canonical JSON contains an unsupported value.");
  if (seen.has(value)) throw new TypeError("Canonical JSON cannot contain circular references.");
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => canonicalValue(item, seen));
    }
    if (!isPlainObject(value)) throw new TypeError("Canonical JSON requires plain objects.");
    const output = Object.create(null);
    for (const key of Object.keys(value).sort()) {
      if (value[key] === undefined) throw new TypeError("Canonical JSON cannot contain undefined values.");
      output[key] = canonicalValue(value[key], seen);
    }
    return output;
  } finally {
    seen.delete(value);
  }
}

export function canonicalizeJson(value) {
  return JSON.stringify(canonicalValue(value));
}

function sha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function requireText(value, field, maxLength = 200) {
  if (typeof value !== "string" || !value.trim() || value.length > maxLength) {
    throw new TypeError(`Approval field '${field}' is invalid.`);
  }
  return value;
}

function parseTime(value, field) {
  const timestamp = typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new TypeError(`Approval field '${field}' is invalid.`);
  return timestamp;
}

function freezeDeep(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freezeDeep(child);
  return Object.freeze(value);
}

function approvalScopeDigest(request) {
  return sha256(canonicalizeJson({
    approval_id: request.approval_id,
    workspace_id: request.workspace_id,
    requested_by: request.requested_by,
    capability_slug: request.capability_slug,
    risk_tier: request.risk_tier,
    input_sha256: request.input_sha256,
    requested_at: request.requested_at,
    expires_at: request.expires_at,
  }));
}

/**
 * Create an approval request artifact. Persist it through an authoritative repository;
 * this pure helper does not store or authenticate the artifact.
 */
export function createApprovalRequest({
  workspace_id,
  requested_by,
  capability_slug,
  risk_tier,
  input,
  now = new Date().toISOString(),
  ttl_ms = 15 * 60 * 1000,
  approval_id = randomUUID(),
}) {
  requireText(workspace_id, "workspace_id", 128);
  requireText(requested_by, "requested_by", 128);
  requireText(capability_slug, "capability_slug");
  requireText(risk_tier, "risk_tier", 40);
  requireText(approval_id, "approval_id", 128);
  const requestedAt = parseTime(now, "now");
  if (!Number.isSafeInteger(ttl_ms) || ttl_ms < 1000 || ttl_ms > 24 * 60 * 60 * 1000) {
    throw new TypeError("Approval TTL must be between 1 second and 24 hours.");
  }
  const inputCanonical = canonicalizeJson(input);
  const request = {
    approval_id,
    workspace_id,
    requested_by,
    capability_slug,
    risk_tier,
    input_sha256: sha256(inputCanonical),
    requested_at: new Date(requestedAt).toISOString(),
    expires_at: new Date(requestedAt + ttl_ms).toISOString(),
    status: "pending",
  };
  request.scope_sha256 = approvalScopeDigest(request);
  return freezeDeep(request);
}

/**
 * Validate an approval loaded from a trusted, durable repository against the exact
 * invocation. The repository, not this digest, is the authority for who approved it.
 */
export function validateCapabilityApproval({
  approval,
  workspace_id,
  actor_user_id,
  capability_slug,
  risk_tier,
  input,
  now = Date.now(),
  require_separation_of_duties = true,
}) {
  const invalid = (code) => Object.freeze({ valid: false, code });
  if (!isPlainObject(approval)) return invalid("approval_not_found");
  let expectedInputDigest;
  try {
    expectedInputDigest = sha256(canonicalizeJson(input));
  } catch {
    return invalid("invalid_approval_input");
  }

  const expected = {
    workspace_id,
    requested_by: actor_user_id,
    capability_slug,
    risk_tier,
    input_sha256: expectedInputDigest,
  };
  for (const [key, value] of Object.entries(expected)) {
    if (approval[key] !== value) return invalid(key === "workspace_id" ? "approval_workspace_mismatch" : "approval_scope_mismatch");
  }
  if (approval.status !== "approved") return invalid("approval_not_approved");
  if (typeof approval.approval_id !== "string" || !approval.approval_id ||
      typeof approval.scope_sha256 !== "string" || !SHA256_PATTERN.test(approval.scope_sha256)) {
    return invalid("approval_record_invalid");
  }
  let requestedAt;
  let expiresAt;
  let approvedAt;
  let currentTime;
  try {
    requestedAt = parseTime(approval.requested_at, "requested_at");
    expiresAt = parseTime(approval.expires_at, "expires_at");
    approvedAt = parseTime(approval.approved_at, "approved_at");
    currentTime = parseTime(now, "now");
  } catch {
    return invalid("approval_record_invalid");
  }
  if (expiresAt <= requestedAt || approvedAt < requestedAt || approvedAt > expiresAt) {
    return invalid("approval_record_invalid");
  }
  if (currentTime >= expiresAt) return invalid("approval_expired");
  if (approvedAt > currentTime) return invalid("approval_not_yet_effective");
  if (require_separation_of_duties && approval.approved_by === actor_user_id) {
    return invalid("self_approval_forbidden");
  }
  if (typeof approval.approved_by !== "string" || !approval.approved_by.trim()) {
    return invalid("approval_record_invalid");
  }
  const expectedScope = approvalScopeDigest({
    approval_id: approval.approval_id,
    workspace_id: approval.workspace_id,
    requested_by: approval.requested_by,
    capability_slug: approval.capability_slug,
    risk_tier: approval.risk_tier,
    input_sha256: approval.input_sha256,
    requested_at: approval.requested_at,
    expires_at: approval.expires_at,
  });
  if (expectedScope !== approval.scope_sha256) return invalid("approval_record_tampered");
  return Object.freeze({ valid: true, approval_id: approval.approval_id, approved_by: approval.approved_by });
}

function auditRecordHash(record) {
  return sha256(canonicalizeJson({
    sequence: record.sequence,
    previous_hash: record.previous_hash,
    occurred_at: record.occurred_at,
    payload_sha256: record.payload_sha256,
    event: record.event,
  }));
}

/** Build one immutable, hash-linked audit record for append-only persistence. */
export function createAuditRecord({
  sequence,
  previous_hash = null,
  event,
  occurred_at = new Date().toISOString(),
}) {
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new TypeError("Audit sequence must be a positive safe integer.");
  }
  if (sequence === 1 && previous_hash !== null) throw new TypeError("The first audit record must have no previous hash.");
  if (sequence > 1 && (typeof previous_hash !== "string" || !SHA256_PATTERN.test(previous_hash))) {
    throw new TypeError("Subsequent audit records require a SHA-256 previous hash.");
  }
  const timestamp = parseTime(occurred_at, "occurred_at");
  if (!isPlainObject(event)) throw new TypeError("Audit event must be a plain object.");
  const normalizedEvent = canonicalValue(event);
  const record = {
    sequence,
    previous_hash,
    occurred_at: new Date(timestamp).toISOString(),
    payload_sha256: sha256(canonicalizeJson(normalizedEvent)),
    event: normalizedEvent,
  };
  record.record_sha256 = auditRecordHash(record);
  return freezeDeep(record);
}

/** Verify ordering, payload digests, and every link in an audit chain. */
export function verifyAuditChain(records) {
  if (!Array.isArray(records)) return Object.freeze({ valid: false, code: "invalid_audit_chain" });
  let previousHash = null;
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    if (!isPlainObject(record) || record.sequence !== index + 1 ||
        record.previous_hash !== previousHash || !isPlainObject(record.event)) {
      return Object.freeze({ valid: false, code: "audit_chain_link_invalid", index });
    }
    try {
      const payloadHash = sha256(canonicalizeJson(record.event));
      if (payloadHash !== record.payload_sha256 || auditRecordHash(record) !== record.record_sha256) {
        return Object.freeze({ valid: false, code: "audit_record_tampered", index });
      }
    } catch {
      return Object.freeze({ valid: false, code: "audit_record_invalid", index });
    }
    previousHash = record.record_sha256;
  }
  return Object.freeze({ valid: true, count: records.length, head_hash: previousHash });
}
