import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const dir = resolve(argument("--dir", join(process.cwd(), "supabase", "migrations")));
const files = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort();
const errors = [];
const expected = files.map((_, index) => String(index + 1).padStart(4, "0"));
const actual = files.map((name) => name.match(/^(\d{4})_/)?.[1]);

if (files.length === 0) errors.push("No SQL migrations found.");
files.forEach((name, index) => {
  if (!actual[index]) errors.push(`Invalid migration filename: ${name}`);
  else if (actual[index] !== expected[index]) {
    errors.push(`Migration sequence gap/order: expected ${expected[index]}, found ${actual[index]} (${name})`);
  }
  const sql = readFileSync(join(dir, name), "utf8");
  if (!/\bcreate\s+table\b/i.test(sql) && !/\balter\s+table\b/i.test(sql) &&
      !/\bcreate\s+or\s+replace\s+function\b/i.test(sql) && !/\bcreate\s+policy\b/i.test(sql) &&
      !/\bcreate\s+(?:unique\s+)?index\b/i.test(sql) && !/\brevoke\s+\w+\s+on\s+function\b/i.test(sql)) {
    errors.push(`Migration has no recognized DDL: ${name}`);
  }
});

if (errors.length) {
  console.error("Migration preflight failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Migration preflight passed: ${files.length} sequentially numbered SQL files.`);
  console.log("Note: this checks filenames/basic DDL only; it does not parse or execute SQL.");
}
