import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadCapabilityRegistry } from "../lib/tools/registry/loader.mjs";

function row(id, slug = `capability-${id}`) {
  return {
    id, slug, module: "sales", module_title: "Sales", engine_id: "engine-sales",
    title: `Capability ${id}`, description: "Fixture capability",
    risk_tier: "read", requires_approval: false, widget_slug: "sample-widget",
    tags: ["test"], input_schema: { type: "object", required: ["tenant_id"], properties: { tenant_id: { type: "string" } } }, hash_sig: "0123456789abcdef",
  };
}

async function fixture(t, records = [row(1), row(2)]) {
  const root = await mkdtemp(path.join(os.tmpdir(), "one2-registry-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const registryPath = path.join(root, "catalog.jsonl");
  const manifestPath = path.join(root, "manifest.json");
  const widgetMapPath = path.join(root, "widgets.json");
  const bytes = Buffer.from(records.map((item) => JSON.stringify(item)).join("\n") + "\n");
  await writeFile(registryPath, bytes);
  await writeFile(widgetMapPath, JSON.stringify({
    "sample-widget": { status: "implemented", component: "sample-widget.tsx" },
  }));
  await writeFile(manifestPath, JSON.stringify({
    source_bytes: bytes.length,
    source_records: records.length,
    source_sha256: createHash("sha256").update(bytes).digest("hex"),
    imported_into_repository: true,
  }));
  return { registryPath, manifestPath, widgetMapPath, bytes };
}

test("loads only a catalog matching its manifest and widget map", async (t) => {
  const paths = await fixture(t);
  const registry = await loadCapabilityRegistry(paths);
  assert.equal(registry.records.length, 2);
  assert.equal(registry.bySlug["capability-2"].id, 2);
  assert.equal(registry.source.sha256, createHash("sha256").update(paths.bytes).digest("hex"));
  assert.equal(Object.isFrozen(registry.records), true);
  assert.equal(Object.isFrozen(registry.records[0]), true);
});

test("rejects a catalog whose bytes do not match the manifest", async (t) => {
  const paths = await fixture(t);
  await writeFile(paths.registryPath, Buffer.concat([paths.bytes, Buffer.from(" ")]));
  await assert.rejects(loadCapabilityRegistry(paths), /byte size does not match manifest/);
});

test("rejects an unimported source manifest", async (t) => {
  const paths = await fixture(t);
  const manifest = JSON.parse(await (await import("node:fs/promises")).readFile(paths.manifestPath, "utf8"));
  manifest.imported_into_repository = false;
  await writeFile(paths.manifestPath, JSON.stringify(manifest));
  await assert.rejects(loadCapabilityRegistry(paths), /catalog has not been imported/);
});

test("rejects duplicate slugs and IDs", async (t) => {
  const paths = await fixture(t, [row(1), row(2, "capability-1")]);
  await assert.rejects(loadCapabilityRegistry(paths), /duplicate capability slug/);
});

test("rejects unmapped widgets", async (t) => {
  const paths = await fixture(t);
  await writeFile(paths.widgetMapPath, JSON.stringify({}));
  await assert.rejects(loadCapabilityRegistry(paths), /missing or invalid widget mapping/);
});


test("reuses the same verified registry promise for repeated loads", async (t) => {
  const { loadCapabilityRegistry, clearCapabilityRegistryCache } = await import("../lib/tools/registry/loader.mjs");
  const paths = await fixture(t);
  clearCapabilityRegistryCache();
  const first = await loadCapabilityRegistry(paths);
  const second = await loadCapabilityRegistry(paths);
  assert.strictEqual(second, first);
  clearCapabilityRegistryCache();
});

test("evicts failed loads so a corrected catalog can be retried", async (t) => {
  const { loadCapabilityRegistry, clearCapabilityRegistryCache } = await import("../lib/tools/registry/loader.mjs");
  const paths = await fixture(t);
  clearCapabilityRegistryCache();
  await writeFile(paths.manifestPath, JSON.stringify({ imported_into_repository: false }));
  await assert.rejects(loadCapabilityRegistry(paths), /manifest source_bytes is invalid/);
  await writeFile(paths.manifestPath, JSON.stringify({
    source_bytes: paths.bytes.length,
    source_records: 2,
    source_sha256: createHash("sha256").update(paths.bytes).digest("hex"),
    imported_into_repository: true,
  }));
  const registry = await loadCapabilityRegistry(paths);
  assert.equal(registry.records.length, 2);
  clearCapabilityRegistryCache();
});

test("rejects input schemas that do not require a trusted tenant string", async (t) => {
  const invalid = row(1);
  invalid.input_schema.required = [];
  const paths = await fixture(t, [invalid]);
  await assert.rejects(loadCapabilityRegistry(paths), /must require tenant_id/);
});
