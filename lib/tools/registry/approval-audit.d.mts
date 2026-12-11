export interface ApprovalRequest {
  approval_id: string;
  workspace_id: string;
  requested_by: string;
  capability_slug: string;
  risk_tier: string;
  input_sha256: string;
  requested_at: string;
  expires_at: string;
  status: "pending";
  scope_sha256: string;
}
export interface ApprovalValidation {
  valid: boolean;
  code?: string;
  approval_id?: string;
  approved_by?: string;
}
export interface AuditRecord {
  sequence: number;
  previous_hash: string | null;
  occurred_at: string;
  payload_sha256: string;
  event: Record<string, unknown>;
  record_sha256: string;
}
export function canonicalizeJson(value: unknown): string;
export function createApprovalRequest(args: {
  workspace_id: string; requested_by: string; capability_slug: string; risk_tier: string;
  input: unknown; now?: string | number; ttl_ms?: number; approval_id?: string;
}): Readonly<ApprovalRequest>;
export function validateCapabilityApproval(args: {
  approval: Record<string, unknown> | null;
  workspace_id: string; actor_user_id: string; capability_slug: string; risk_tier: string;
  input: unknown; now?: string | number; require_separation_of_duties?: boolean;
}): Readonly<ApprovalValidation>;
export function createAuditRecord(args: {
  sequence: number; previous_hash?: string | null; event: Record<string, unknown>;
  occurred_at?: string | number;
}): Readonly<AuditRecord>;
export function verifyAuditChain(records: unknown[]): Readonly<{
  valid: boolean; code?: string; index?: number; count?: number; head_hash?: string | null;
}>;
