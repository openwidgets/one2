import type { CapabilityManifest, CapabilitySearchRequest, CapabilitySearchResponse } from "../contracts";

export interface VerifiedCapabilityRegistry {
  records: CapabilityManifest[];
  bySlug: Record<string, CapabilityManifest>;
  widgetMap: Record<string, { status: "implemented" | "pending"; component?: string; reason?: string }>;
  source: { sha256: string; bytes: number; records: number };
}

export function searchCapabilities(
  registry: Pick<VerifiedCapabilityRegistry, "records">,
  request?: CapabilitySearchRequest,
): CapabilitySearchResponse;

export function searchRepositoryCapabilities(
  request?: CapabilitySearchRequest,
  paths?: { registryPath?: string; manifestPath?: string; widgetMapPath?: string },
): Promise<CapabilitySearchResponse>;
