import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const dir = resolve(argument("--dir", join(process.cwd(), "supabase", "migrations")));
const requiredStart = process.argv.includes("--require-start") ? argument("--require-start", "") : null;
const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
const errors = [];
const actual = files.map((name) => name.match(/^(\d{4})_/)?.[1]);

if (files.length === 0) errors.push("No SQL migrations found.");
if (requiredStart && actual[0] !== requiredStart) {
  errors.push("Migration baseline mismatch: required " + requiredStart + ", found " + (actual[0] || "no valid migration"));
}
const start = actual.find((value) => value !== undefined);
if (start) {
  let expected = Number(start);
  files.forEach((name, index) => {
    if (!actual[index]) errors.push("Invalid migration filename: " + name);
    else if (Number(actual[index]) !== expected) {
      errors.push("Migration sequence gap/order: expected " + String(expected).padStart(4, "0") + ", found " + actual[index] + " (" + name + ")");
    }
    expected += 1;
    const sql = readFileSync(join(dir, name), "utf8");
    if (!/\bcreate\s+table\b/i.test(sql) && !/\balter\s+table\b/i.test(sql) &&
        !/\bcreate\s+or\s+replace\s+function\b/i.test(sql) && !/\bcreate\s+policy\b/i.test(sql) &&
        !/\bcreate\s+(?:unique\s+)?index\b/i.test(sql) && !/\brevoke\s+\w+\s+on\s+function\b/i.test(sql)) {
      errors.push("Migration has no recognized DDL: " + name);
    }
  });
}

if (errors.length) {
  console.error("Migration preflight failed:");
  for (const error of errors) console.error("- " + error);
  process.exitCode = 1;
} else {
  console.log("Migration preflight passed: " + files.length + " sequential SQL files from baseline " + (start || "unknown") + ".");
  if (start !== "0001") console.warn("Partial migration history detected (starts at " + start + "). This is valid for incremental repository changes only when the target database already has the earlier schema and migration history.");
  console.log("Note: this checks filenames/basic DDL only; it does not parse or execute SQL.");
}
