/** Shared app-owned contracts for capability discovery and invocation. */
export type CapabilityRiskTier = "read" | "write" | "external_comms" | "financial" | "destructive";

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
  hash_sig?: string;
}

export interface CapabilitySearchRequest { query?: string; module?: string; limit?: number; }
export interface CapabilitySearchResponse { items: CapabilityManifest[]; total: number; }

export interface CapabilityInvocation {
  capability_slug: string;
  input: Record<string, unknown>;
  /** Defaults to true. False requests execution and is subject to server policy. */
  dry_run?: boolean;
}

export interface CapabilityExecutionContext {
  workspace_id: string;
  actor_user_id: string;
  request_id: string;
  permissions: string[];
}

export type CapabilityExecutionResult =
  | { status: "validated"; request_id: string; capability_slug: string; risk_tier: CapabilityRiskTier; requires_approval: boolean; side_effects: false }
  | { status: "succeeded"; execution_id: string; output: Record<string, unknown> }
  | { status: "rejected"; code: string; message: string }
  | { status: "failed"; execution_id: string; code: string; message: string };
