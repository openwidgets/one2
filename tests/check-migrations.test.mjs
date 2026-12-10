import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const checker = fileURLToPath(new URL("../scripts/check-migrations.mjs", import.meta.url));

function fixture(names) {
  const cwd = mkdtempSync(join(tmpdir(), "one2-migrations-"));
  const dir = join(cwd, "migrations");
  mkdirSync(dir, { recursive: true });
  for (const name of names) writeFileSync(join(dir, name), "create table public.fixture (id int);\\n");
  return { cwd, dir };
}

test("accepts sequential migration files from the initial baseline", () => {
  const { cwd, dir } = fixture(["0001_first.sql", "0002_second.sql"]);
  try {
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /2 sequential SQL files from baseline 0001/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("accepts a contiguous incremental migration slice and warns about missing history", () => {
  const { cwd, dir } = fixture(["0059_storefront.sql", "0060_enquiries.sql"]);
  try {
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /Partial migration history detected/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("rejects a migration numbering gap", () => {
  const { cwd, dir } = fixture(["0059_storefront.sql", "0061_next.sql"]);
  try {
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /expected 0060, found 0061/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("can require a complete migration baseline when explicitly requested", () => {
  const { cwd, dir } = fixture(["0059_storefront.sql"]);
  try {
    const result = spawnSync(process.execPath, [checker, "--dir", dir, "--require-start", "0001"], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /required 0001, found 0059/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("rejects migration files without recognizable DDL", () => {
  const { cwd, dir } = fixture(["0001_notes.sql"]);
  try {
    writeFileSync(join(dir, "0001_notes.sql"), "-- documentation only\\n");
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no recognized DDL/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
