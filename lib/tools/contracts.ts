/**
 * Shared, app-owned contracts for the one2 tools integration.
 *
 * These types intentionally do not implement execution or authorization.
 * Server handlers must resolve workspace identity from the authenticated
 * session; never accept a tenant/workspace ID as an authority from the client.
 */

export type CapabilityRiskTier =
  | "read"
  | "write"
  | "external_comms"
  | "financial"
  | "destructive";

export interface CapabilityManifest {
  id: number;
  slug: string;
  module: string;
  module_title: string;
  engine_id: string;
  title: string;
  description: string;
  risk_tier: CapabilityRiskTier;
  requires_approval: boolean;
  widget_slug: string;
  tags: string[];
  input_schema: Record<string, unknown>;
  /** Source-catalog integrity marker; never use as authorization evidence. */
  hash_sig?: string;
}

export interface CapabilitySearchRequest {
  query?: string;
  module?: string;
  limit?: number;
}

export interface CapabilitySearchResponse {
  items: CapabilityManifest[];
  total: number;
}

export interface CapabilityInvocation {
  /** Stable slug from the trusted capability registry. */
  capability_slug: string;
  /** Capability-specific input; validated server-side against input_schema. */
  input: Record<string, unknown>;
  /** Requests validation/planning only; it never bypasses authorization. */
  dry_run?: boolean;
}

/**
 * Server-only execution context. Construct this from the authenticated
 * principal and verified workspace membership, never from request JSON.
 */
export interface CapabilityExecutionContext {
  workspace_id: string;
  actor_user_id: string;
  request_id: string;
  permissions: string[];
}

export type CapabilityExecutionResult =
  | {
      status: "succeeded";
      execution_id: string;
      output: Record<string, unknown>;
    }
  | {
      status: "approval_required";
      execution_id: string;
      approval_id: string;
    }
  | {
      status: "rejected";
      code: string;
      message: string;
    }
  | {
      status: "failed";
      execution_id?: string;
      code: string;
      message: string;
    };
