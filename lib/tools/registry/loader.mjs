import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const DEFAULT_REGISTRY_PATH = "lib/tools/registry/data/capabilities_10000.jsonl";
const DEFAULT_MANIFEST_PATH = "lib/tools/registry/source-manifest.json";
const DEFAULT_WIDGET_MAP_PATH = "lib/tools/widget-map.json";
const MAX_REGISTRY_BYTES = 32 * 1024 * 1024;
const RISK_TIERS = new Set(["read", "write", "external_comms", "financial", "destructive"]);

function assert(condition, message) {
  if (!condition) throw new Error(`Capability registry rejected: ${message}`);
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function validateRow(row, line) {
  assert(row && typeof row === "object" && !Array.isArray(row), `line ${line} must be an object`);
  for (const key of ["slug", "module", "module_title", "engine_id", "title", "description", "risk_tier", "widget_slug"]) {
    assert(typeof row[key] === "string" && row[key].trim(), `line ${line}: ${key} must be a non-empty string`);
  }
  assert(Number.isSafeInteger(row.id) && row.id > 0, `line ${line}: id must be a positive safe integer`);
  assert(typeof row.requires_approval === "boolean", `line ${line}: requires_approval must be boolean`);
  assert(RISK_TIERS.has(row.risk_tier), `line ${line}: invalid risk_tier`);
  assert(Array.isArray(row.tags) && row.tags.every((tag) => typeof tag === "string"), `line ${line}: tags must be strings`);
  assert(row.input_schema && typeof row.input_schema === "object" && !Array.isArray(row.input_schema), `line ${line}: input_schema must be an object`);
  assert(row.input_schema.type === "object", `line ${line}: input_schema.type must be object`);
  const schema = row.input_schema;
  assert(schema.properties && typeof schema.properties === "object" && !Array.isArray(schema.properties), `line ${line}: input_schema.properties must be an object`);
  assert(Array.isArray(schema.required) && schema.required.every((key) => typeof key === "string"), `line ${line}: input_schema.required must be an array of strings`);
  for (const key of schema.required) {
    assert(Object.hasOwn(schema.properties, key), `line ${line}: required input '${key}' has no property schema`);
  }
  assert(schema.required.includes("tenant_id"), `line ${line}: input_schema must require tenant_id`);
  assert(schema.properties.tenant_id?.type === "string", `line ${line}: tenant_id must be a string`);
  const schemaTypes = new Set(["string", "number", "integer", "boolean", "object", "array", "null"]);
  for (const [key, property] of Object.entries(schema.properties)) {
    assert(property && typeof property === "object" && !Array.isArray(property), `line ${line}: schema for '${key}' must be an object`);
    assert(property.type === undefined || schemaTypes.has(property.type), `line ${line}: unsupported schema type for '${key}'`);
  }
  assert(row.hash_sig === undefined || (typeof row.hash_sig === "string" && /^[a-f0-9]{16}$/i.test(row.hash_sig)), `line ${line}: invalid hash_sig format`);
}

async function loadCapabilityRegistryUncached({
  registryPath = DEFAULT_REGISTRY_PATH,
  manifestPath = DEFAULT_MANIFEST_PATH,
  widgetMapPath = DEFAULT_WIDGET_MAP_PATH,
} = {}) {
  const [manifestText, widgetMapText] = await Promise.all([
    readFile(path.resolve(manifestPath), "utf8"),
    readFile(path.resolve(widgetMapPath), "utf8"),
  ]);
  let manifest;
  let widgetMap;
  try {
    manifest = JSON.parse(manifestText);
    widgetMap = JSON.parse(widgetMapText);
  } catch {
    throw new Error("Capability registry rejected: manifest or widget map is invalid JSON");
  }

  assert(Number.isSafeInteger(manifest.source_bytes) && manifest.source_bytes > 0, "manifest source_bytes is invalid");
  assert(Number.isSafeInteger(manifest.source_records) && manifest.source_records > 0, "manifest source_records is invalid");
  assert(typeof manifest.source_sha256 === "string" && /^[a-f0-9]{64}$/i.test(manifest.source_sha256), "manifest SHA-256 is invalid");
  assert(manifest.imported_into_repository === true, "catalog has not been imported into this repository");
  assert(widgetMap && typeof widgetMap === "object" && !Array.isArray(widgetMap), "widget map must be an object");

  const absoluteRegistryPath = path.resolve(registryPath);
  const fileStat = await stat(absoluteRegistryPath);
  assert(fileStat.isFile(), "registry path is not a file");
  assert(fileStat.size <= MAX_REGISTRY_BYTES, "registry exceeds the 32 MiB safety limit");
  assert(fileStat.size === manifest.source_bytes, "registry byte size does not match manifest");

  const bytes = await readFile(absoluteRegistryPath);
  const digest = createHash("sha256").update(bytes).digest("hex");
  assert(digest === manifest.source_sha256.toLowerCase(), "registry SHA-256 does not match manifest");

  const text = bytes.toString("utf8");
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  assert(lines.length === manifest.source_records, "registry record count does not match manifest");

  const records = [];
  const slugs = new Set();
  const ids = new Set();
  const usedWidgets = new Set();
  for (let index = 0; index < lines.length; index += 1) {
    let row;
    try {
      row = JSON.parse(lines[index]);
    } catch {
      throw new Error(`Capability registry rejected: invalid JSON on line ${index + 1}`);
    }
    validateRow(row, index + 1);
    assert(!slugs.has(row.slug), `duplicate capability slug '${row.slug}'`);
    assert(!ids.has(row.id), `duplicate capability id ${row.id}`);
    slugs.add(row.slug);
    ids.add(row.id);
    usedWidgets.add(row.widget_slug);

    const mapping = widgetMap[row.widget_slug];
    assert(mapping && ["implemented", "pending"].includes(mapping.status), `missing or invalid widget mapping for '${row.widget_slug}'`);
    assert(mapping.status !== "implemented" || (typeof mapping.component === "string" && mapping.component.trim()), `implemented widget '${row.widget_slug}' has no component`);
    assert(mapping.status !== "pending" || !mapping.component, `pending widget '${row.widget_slug}' must not declare a component`);
    records.push(row);
  }

  for (const slug of Object.keys(widgetMap)) {
    assert(usedWidgets.has(slug), `widget map contains unused slug '${slug}'`);
  }
  const sortedIds = [...ids].sort((a, b) => a - b);
  assert(sortedIds[0] === 1 && sortedIds.at(-1) === records.length, "record IDs must be contiguous from 1");

  return deepFreeze({
    records,
    bySlug: Object.fromEntries(records.map((record) => [record.slug, record])),
    widgetMap,
    source: { sha256: digest, bytes: fileStat.size, records: records.length },
  });
}


const registryCache = new Map();

/**
 * Cache a successfully verified immutable catalog for this server process.
 * Deployments are immutable; a failed load is evicted so a transient filesystem
 * or deployment error can be retried on the next request.
 */
export async function loadCapabilityRegistry(paths = {}) {
  const registryPath = path.resolve(paths.registryPath ?? DEFAULT_REGISTRY_PATH);
  const manifestPath = path.resolve(paths.manifestPath ?? DEFAULT_MANIFEST_PATH);
  const widgetMapPath = path.resolve(paths.widgetMapPath ?? DEFAULT_WIDGET_MAP_PATH);
  const key = JSON.stringify([registryPath, manifestPath, widgetMapPath]);

  let pending = registryCache.get(key);
  if (!pending) {
    pending = loadCapabilityRegistryUncached({ registryPath, manifestPath, widgetMapPath });
    registryCache.set(key, pending);
    pending.catch(() => {
      if (registryCache.get(key) === pending) registryCache.delete(key);
    });
  }
  return pending;
}

/** Test-only cache reset; production callers should rely on immutable deployments. */
export function clearCapabilityRegistryCache() {
  registryCache.clear();
}
