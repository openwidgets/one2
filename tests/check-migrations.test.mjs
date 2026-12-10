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
  for (const name of names) writeFileSync(join(dir, name), "create table public.fixture (id int);\n");
  return { cwd, dir };
}

test("accepts sequential migration files", () => {
  const { cwd, dir } = fixture(["0001_first.sql", "0002_second.sql"]);
  try {
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /2 sequentially numbered SQL files/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("rejects a migration numbering gap", () => {
  const { cwd, dir } = fixture(["0001_first.sql", "0003_third.sql"]);
  try {
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /expected 0002, found 0003/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("rejects migration files without recognizable DDL", () => {
  const { cwd, dir } = fixture(["0001_notes.sql"]);
  try {
    writeFileSync(join(dir, "0001_notes.sql"), "-- documentation only\n");
    const result = spawnSync(process.execPath, [checker, "--dir", dir], { encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /no recognized DDL/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
