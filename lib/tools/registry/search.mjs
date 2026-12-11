import { loadCapabilityRegistry } from "./loader.mjs";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const MAX_QUERY_LENGTH = 120;
const MAX_MODULE_LENGTH = 80;
const MAX_ORGANIZATION_ID_LENGTH = 128;

/** Parse the public endpoint query string without accepting ambiguous duplicate parameters. */
export function parseCapabilitySearchParams(params) {
  if (!params || typeof params.getAll !== "function" || typeof params.keys !== "function" || typeof params.get !== "function") {
    return { ok: false, error: "Invalid capability search parameters." };
  }
  const allowed = new Set(["q", "module", "limit", "organization_id"]);
  for (const key of new Set([...params.keys()])) {
    if (!allowed.has(key)) return { ok: false, error: "Invalid capability search parameters." };
    if (params.getAll(key).length !== 1) return { ok: false, error: "Invalid capability search parameters." };
  }
  const query = params.get("q") ?? "";
  const module = params.get("module") ?? "";
  const rawLimit = params.get("limit");
  const organizationId = params.get("organization_id");
  const limit = rawLimit === null ? DEFAULT_LIMIT : (/^[1-9]\d*$/.test(rawLimit) ? Number(rawLimit) : NaN);
  if (query.length > MAX_QUERY_LENGTH || module.length > MAX_MODULE_LENGTH ||
      !Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT ||
      (organizationId !== null && (!organizationId.trim() || organizationId.length > MAX_ORGANIZATION_ID_LENGTH))) {
    return { ok: false, error: "Invalid capability search parameters." };
  }
  return { ok: true, query, module, limit, organizationId };
}


function normalizeText(value) {
  return typeof value === "string" ? value.toLowerCase() : "";
}

function tokenize(value) {
  return normalizeText(value).match(/[\p{L}\p{N}_-]+/gu) ?? [];
}

function scoreRecord(record, query, terms) {
  if (!terms.length) return 0;
  const title = normalizeText(record.title);
  const slug = normalizeText(record.slug);
  const description = normalizeText(record.description);
  const module = normalizeText(record.module_title);
  const tags = (record.tags ?? []).map(normalizeText);
  const fields = [title, slug, description, module, normalizeText(record.engine_id), ...tags];
  if (!terms.every((term) => fields.some((field) => field.includes(term)))) return -1;

  let score = 0;
  if (title === query) score += 100;
  if (slug === query) score += 95;
  if (title.startsWith(query)) score += 50;
  if (slug.startsWith(query)) score += 45;
  if (title.includes(query)) score += 30;
  if (slug.includes(query)) score += 25;
  for (const term of terms) {
    if (title.includes(term)) score += 10;
    if (slug.includes(term)) score += 8;
    if (tags.some((tag) => tag === term)) score += 7;
    else if (tags.some((tag) => tag.includes(term))) score += 4;
    if (module.includes(term)) score += 3;
    if (description.includes(term)) score += 1;
  }
  return score;
}

function publicManifest(record) {
  const { hash_sig: _sourceIntegrityMarker, ...manifest } = record;
  return manifest;
}

/**
 * Search a previously verified, immutable capability registry.
 * This function performs metadata discovery only; it never authorizes or executes a capability.
 */
export function searchCapabilities(registry, request = {}) {
  if (!registry || !Array.isArray(registry.records)) {
    throw new TypeError("A verified capability registry is required.");
  }
  if (!request || typeof request !== "object" || Array.isArray(request)) {
    throw new TypeError("Search request must be an object.");
  }

  const rawQuery = request.query ?? "";
  const rawModule = request.module ?? "";
  if (typeof rawQuery !== "string" || rawQuery.length > MAX_QUERY_LENGTH) {
    throw new TypeError(`query must be a string no longer than ${MAX_QUERY_LENGTH} characters.`);
  }
  if (typeof rawModule !== "string" || rawModule.length > 80) {
    throw new TypeError("module must be a string no longer than 80 characters.");
  }
  const requestedLimit = request.limit ?? DEFAULT_LIMIT;
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > MAX_LIMIT) {
    throw new RangeError(`limit must be an integer between 1 and ${MAX_LIMIT}.`);
  }

  const query = rawQuery.trim().toLowerCase();
  const terms = tokenize(query);
  const moduleFilter = rawModule.trim().toLowerCase();
  const matches = [];

  for (const record of registry.records) {
    if (moduleFilter && normalizeText(record.module) !== moduleFilter && normalizeText(record.module_title) !== moduleFilter) {
      continue;
    }
    const score = scoreRecord(record, query, terms);
    if (score < 0) continue;
    matches.push({ record, score });
  }

  matches.sort((a, b) => b.score - a.score || a.record.id - b.record.id);
  return {
    items: matches.slice(0, requestedLimit).map(({ record }) => publicManifest(record)),
    total: matches.length,
  };
}

/** Load and search the repository's verified catalog in one server-side operation. */
export async function searchRepositoryCapabilities(request = {}, paths = {}) {
  const registry = await loadCapabilityRegistry(paths);
  return searchCapabilities(registry, request);
}
