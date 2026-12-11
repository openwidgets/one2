import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { importCapabilityRegistry } from "../scripts/import-capability-registry.mjs";

function row(id, slug = `capability-${id}`) {
  return {
    id, slug, module: "sales", module_title: "Sales", engine_id: "sales-engine",
    title: `Capability ${id}`, description: "Importer test record",
    risk_tier: "read", requires_approval: false, widget_slug: "sample-widget",
    tags: ["sales"], input_schema: { type: "object", properties: {} },
  };
}

async function setup(t, rows = [row(1), row(2)]) {
  const root = await mkdtemp(path.join(os.tmpdir(), "one2-registry-import-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const sourcePath = path.join(root, "source.jsonl");
  const destinationPath = path.join(root, "repo", "catalog.jsonl");
  const manifestPath = path.join(root, "manifest.json");
  const widgetMapPath = path.join(root, "widgets.json");
  const bytes = Buffer.from(rows.map((item) => JSON.stringify(item)).join("\n") + "\n");
  await writeFile(sourcePath, bytes);
  await writeFile(widgetMapPath, JSON.stringify({
    "sample-widget": { status: "implemented", component: "sample-widget.tsx" },
  }));
  await writeFile(manifestPath, JSON.stringify({
    source_sha256: createHash("sha256").update(bytes).digest("hex"),
    source_bytes: bytes.length,
    source_records: rows.length,
    imported_into_repository: false,
    validation: { jsonl_records: rows.length },
    notes: ["Catalog is not yet committed."],
  }));
  return { sourcePath, destinationPath, manifestPath, widgetMapPath, bytes };
}

test("imports an exact catalog and flips the manifest only after verification", async (t) => {
  const paths = await setup(t);
  const result = await importCapabilityRegistry(paths);
  assert.equal(result.imported, true);
  assert.equal(result.records, 2);
  assert.deepEqual(await readFile(paths.destinationPath), paths.bytes);
  const manifest = JSON.parse(await readFile(paths.manifestPath, "utf8"));
  assert.equal(manifest.imported_into_repository, true);
  assert.equal(manifest.imported_sha256, result.sha256);
  assert.equal(manifest.notes.some((note) => /not yet committed/i.test(note)), false);
});

test("rejects a source with the wrong checksum without creating the destination", async (t) => {
  const paths = await setup(t);
  await writeFile(paths.sourcePath, Buffer.concat([paths.bytes, Buffer.from(" ")]));
  await assert.rejects(importCapabilityRegistry(paths), /byte size does not match/);
  await assert.rejects(readFile(paths.destinationPath), { code: "ENOENT" });
});

test("rejects invalid records even when the checksum is pinned", async (t) => {
  const paths = await setup(t, [row(1), { ...row(2), risk_tier: "unknown" }]);
  await assert.rejects(importCapabilityRegistry(paths), /validation failed/);
  await assert.rejects(readFile(paths.destinationPath), { code: "ENOENT" });
});

test("refuses to overwrite a different destination catalog", async (t) => {
  const paths = await setup(t);
  const { mkdir } = await import("node:fs/promises");
  await mkdir(path.dirname(paths.destinationPath), { recursive: true });
  await writeFile(paths.destinationPath, "different catalog");
  await assert.rejects(importCapabilityRegistry(paths), /refusing to overwrite/);
  assert.equal(await readFile(paths.destinationPath, "utf8"), "different catalog");
});
