export interface CapabilityDispatchContext {
  workspace_id: string;
  actor_user_id: string;
  request_id: string;
  permissions: string[];
}

export interface CapabilityDispatchInvocation {
  capability_slug: string;
  input: Record<string, unknown>;
  dry_run?: boolean;
}

export type CapabilityDispatchResult =
  | {
      status: "validated";
      request_id: string;
      capability_slug: string;
      risk_tier: string;
      requires_approval: boolean;
      side_effects: false;
    }
  | { status: "succeeded"; execution_id: string; output: Record<string, unknown> }
  | { status: "rejected"; code: string; message: string }
  | { status: "failed"; execution_id: string; code: string; message: string };

export function dispatchCapabilityInvocation(options: {
  registry: { bySlug: Record<string, any> };
  invocation: CapabilityDispatchInvocation;
  context: CapabilityDispatchContext;
  handlers?: Record<string, (
    input: Readonly<Record<string, unknown>>,
    context: Omit<CapabilityDispatchContext, "permissions"> & { execution_id: string },
    signal: AbortSignal,
  ) => Promise<Record<string, unknown>> | Record<string, unknown>>;
  timeoutMs?: number;
}): Promise<CapabilityDispatchResult>;

export { prepareCapabilityInput, evaluateCapabilityRisk } from "./runtime-policy.mjs";
