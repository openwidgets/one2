#!/usr/bin/env node
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateRegistryText } from "./validate-capability-registry.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function importCapabilityRegistry({
  sourcePath,
  destinationPath = path.join(ROOT, "lib/tools/registry/data/capabilities_10000.jsonl"),
  manifestPath = path.join(ROOT, "lib/tools/registry/source-manifest.json"),
  widgetMapPath = path.join(ROOT, "lib/tools/widget-map.json"),
} = {}) {
  if (!sourcePath) throw new Error("A source JSONL path is required.");

  const [manifestText, widgetMapText] = await Promise.all([
    readFile(manifestPath, "utf8"),
    readFile(widgetMapPath, "utf8"),
  ]);
  const manifest = JSON.parse(manifestText);
  const widgetMap = JSON.parse(widgetMapText);
  const sourceStat = await stat(sourcePath);
  if (!sourceStat.isFile()) throw new Error("Source path must be a regular file.");
  if (sourceStat.size !== manifest.source_bytes) throw new Error("Source byte size does not match the pinned manifest.");

  const sourceBytes = await readFile(sourcePath);
  const digest = createHash("sha256").update(sourceBytes).digest("hex");
  if (digest !== String(manifest.source_sha256).toLowerCase()) {
    throw new Error("Source SHA-256 does not match the pinned manifest.");
  }

  const sourceText = sourceBytes.toString("utf8");
  const validation = validateRegistryText(sourceText, {
    expectedCount: manifest.source_records,
    widgetMap,
  });
  if (!validation.ok) {
    throw new Error(`Source catalog validation failed: ${validation.errors.slice(0, 5).join("; ")}`);
  }

  await mkdir(path.dirname(destinationPath), { recursive: true });
  let destinationExists = false;
  try {
    const destinationStat = await stat(destinationPath);
    destinationExists = destinationStat.isFile();
    if (!destinationExists) throw new Error("Destination exists and is not a regular file.");
    const existingDigest = createHash("sha256").update(await readFile(destinationPath)).digest("hex");
    if (existingDigest !== digest) throw new Error("A different registry already exists at the destination; refusing to overwrite it.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  if (!destinationExists) {
    const temporaryPath = `${destinationPath}.import-${process.pid}.tmp`;
    try {
      await copyFile(sourcePath, temporaryPath);
      const copiedDigest = createHash("sha256").update(await readFile(temporaryPath)).digest("hex");
      if (copiedDigest !== digest) throw new Error("Copied catalog checksum changed during import.");
      await rename(temporaryPath, destinationPath);
    } catch (error) {
      const { unlink } = await import("node:fs/promises");
      await unlink(temporaryPath).catch(() => undefined);
      throw error;
    }
  }

  const updatedManifest = {
    ...manifest,
    imported_into_repository: true,
    imported_file: path.relative(ROOT, destinationPath).split(path.sep).join("/"),
    imported_sha256: digest,
    imported_bytes: sourceStat.size,
    validation: {
      ...manifest.validation,
      jsonl_records: validation.recordCount,
      unique_slugs: validation.uniqueSlugCount,
      modules: validation.moduleCount,
      engines: validation.engineCount,
      widget_slugs: validation.widgetSlugCount,
    },
    notes: (manifest.notes ?? []).filter((note) => !/not yet committed|not imported/i.test(note)),
  };

  const manifestTemporaryPath = `${manifestPath}.import-${process.pid}.tmp`;
  await writeFile(manifestTemporaryPath, `${JSON.stringify(updatedManifest, null, 2)}\n`, "utf8");
  await rename(manifestTemporaryPath, manifestPath);

  return {
    imported: true,
    destinationPath,
    sha256: digest,
    bytes: sourceStat.size,
    records: validation.recordCount,
    modules: validation.moduleCount,
    engines: validation.engineCount,
    widgetSlugs: validation.widgetSlugCount,
  };
}

async function main() {
  const sourcePath = process.argv[2];
  if (!sourcePath) {
    console.error("Usage: node scripts/import-capability-registry.mjs <source-capabilities.jsonl>");
    process.exitCode = 2;
    return;
  }
  try {
    const result = await importCapabilityRegistry({ sourcePath: path.resolve(sourcePath) });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(`Capability registry import failed: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
