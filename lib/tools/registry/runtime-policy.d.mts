export interface CapabilityInputRecord {
  risk_tier: "read" | "write" | "external_comms" | "financial" | "destructive";
  requires_approval: boolean;
  input_schema: Record<string, unknown> & {
    type: "object";
    required: string[];
    properties: Record<string, { type?: string | string[]; [key: string]: unknown }>;
    additionalProperties?: boolean;
  };
}

export function prepareCapabilityInput(
  record: CapabilityInputRecord,
  input: Record<string, unknown>,
  trustedTenantId: string,
): Readonly<Record<string, unknown>>;

export function evaluateCapabilityRisk(record: Pick<CapabilityInputRecord, "risk_tier" | "requires_approval">): {
  riskTier: CapabilityInputRecord["risk_tier"];
  requiresApproval: boolean;
  executionAllowed: false;
  reason: "execution_runtime_not_available";
};
