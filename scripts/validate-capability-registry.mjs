#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const EXPECTED_COUNT = 10_000;
const ALLOWED_RISK_TIERS = new Set([
  "read",
  "write",
  "external_comms",
  "financial",
  "destructive",
]);

function fail(message) {
  console.error(`Capability registry validation failed: ${message}`);
  process.exitCode = 1;
}

function validateCapability(row, lineNumber) {
  const requiredStrings = [
    "slug",
    "module",
    "module_title",
    "engine_id",
    "title",
    "description",
    "risk_tier",
    "widget_slug",
  ];
  for (const key of requiredStrings) {
    if (typeof row[key] !== "string" || row[key].trim() === "") {
      throw new Error(`line ${lineNumber}: ${key} must be a non-empty string`);
    }
  }
  if (!Number.isInteger(row.id) || row.id < 1) {
    throw new Error(`line ${lineNumber}: id must be a positive integer`);
  }
  if (typeof row.requires_approval !== "boolean") {
    throw new Error(`line ${lineNumber}: requires_approval must be boolean`);
  }
  if (!ALLOWED_RISK_TIERS.has(row.risk_tier)) {
    throw new Error(`line ${lineNumber}: unsupported risk_tier '${row.risk_tier}'`);
  }
  if (!Array.isArray(row.tags) || row.tags.some((tag) => typeof tag !== "string")) {
    throw new Error(`line ${lineNumber}: tags must be an array of strings`);
  }
  if (!row.input_schema || typeof row.input_schema !== "object" || Array.isArray(row.input_schema)) {
    throw new Error(`line ${lineNumber}: input_schema must be a JSON object`);
  }
  if (row.input_schema.type !== "object") {
    throw new Error(`line ${lineNumber}: input_schema.type must be 'object'`);
  }
  if (row.hash_sig !== undefined && (typeof row.hash_sig !== "string" || !/^[a-f0-9]{16}$/i.test(row.hash_sig))) {
    throw new Error(`line ${lineNumber}: hash_sig must be a 16-character hex string when present`);
  }
}

export function validateRegistryText(text, { expectedCount = EXPECTED_COUNT, widgetMap } = {}) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const errors = [];
  const slugs = new Set();
  const modules = new Set();
  const engines = new Set();
  const widgetSlugs = new Set();
  const ids = new Set();

  for (let index = 0; index < lines.length; index += 1) {
    let row;
    try {
      row = JSON.parse(lines[index]);
      validateCapability(row, index + 1);
      if (slugs.has(row.slug)) throw new Error(`line ${index + 1}: duplicate slug '${row.slug}'`);
      if (ids.has(row.id)) throw new Error(`line ${index + 1}: duplicate id ${row.id}`);
      slugs.add(row.slug);
      ids.add(row.id);
      modules.add(row.module);
      engines.add(row.engine_id);
      widgetSlugs.add(row.widget_slug);
    } catch (error) {
      errors.push(error.message);
    }
  }

  if (expectedCount !== null && lines.length !== expectedCount) {
    errors.push(`expected ${expectedCount} records, found ${lines.length}`);
  }

  if (ids.size === lines.length && lines.length > 0) {
    const sortedIds = [...ids].sort((a, b) => a - b);
    if (sortedIds[0] !== 1 || sortedIds.at(-1) !== lines.length) {
      errors.push("record IDs must form the contiguous range 1..record_count");
    }
  }

  const widgetCoverage = [];
  if (widgetMap) {
    for (const slug of [...widgetSlugs].sort()) {
      const mapping = widgetMap[slug];
      if (!mapping) {
        errors.push(`widget_slug '${slug}' is missing from the widget map`);
        continue;
      }
      if (!["implemented", "pending"].includes(mapping.status)) {
        errors.push(`widget_slug '${slug}' has invalid mapping status`);
        continue;
      }
      if (mapping.status === "implemented" && !mapping.component) {
        errors.push(`widget_slug '${slug}' is implemented but has no component`);
      }
      if (mapping.status === "pending" && mapping.component) {
        errors.push(`widget_slug '${slug}' is pending but declares a component`);
      }
      widgetCoverage.push({ slug, ...mapping });
    }
    for (const slug of Object.keys(widgetMap)) {
      if (!widgetSlugs.has(slug)) errors.push(`widget map contains unused slug '${slug}'`);
    }
  }

  return {
    ok: errors.length === 0,
    recordCount: lines.length,
    uniqueSlugCount: slugs.size,
    moduleCount: modules.size,
    engineCount: engines.size,
    widgetSlugCount: widgetSlugs.size,
    widgetCoverage,
    errors,
  };
}

function main() {
  const inputPath = process.argv[2];
  const widgetMapPath = process.argv[3] ?? "lib/tools/widget-map.json";
  if (!inputPath) {
    console.error("Usage: node scripts/validate-capability-registry.mjs <registry.jsonl> [widget-map.json]");
    process.exit(2);
  }
  const absoluteInput = path.resolve(inputPath);
  const absoluteMap = path.resolve(widgetMapPath);
  let widgetMap;
  try {
    widgetMap = JSON.parse(fs.readFileSync(absoluteMap, "utf8"));
  } catch (error) {
    fail(`cannot read widget map: ${error.message}`);
    return;
  }
  let text;
  try {
    text = fs.readFileSync(absoluteInput, "utf8");
  } catch (error) {
    fail(`cannot read registry: ${error.message}`);
    return;
  }

  const result = validateRegistryText(text, { widgetMap });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main();
}
