import test from "node:test";
import assert from "node:assert/strict";
import { safeInternalRedirect } from "../lib/security/safe-redirect.js";

const origin = "https://one2.app";

test("allows same-origin absolute paths, query strings and fragments", () => {
  assert.equal(safeInternalRedirect("/dashboard?tab=orders#recent", origin), "/dashboard?tab=orders#recent");
});

test("rejects protocol-relative and absolute foreign URLs", () => {
  assert.equal(safeInternalRedirect("//evil.example/path", origin), "/");
  assert.equal(safeInternalRedirect("https://evil.example/path", origin), "/");
});

test("rejects backslash-based URL parser escapes", () => {
  assert.equal(safeInternalRedirect("/\\\\evil.example/path", origin), "/");
  assert.equal(safeInternalRedirect("/%5c%5cevil.example/path", origin), "/%5c%5cevil.example/path");
});

test("rejects control characters, non-path inputs and oversized values", () => {
  assert.equal(safeInternalRedirect("/dashboard\\nLocation: https://evil.example", origin), "/");
  assert.equal(safeInternalRedirect("dashboard", origin), "/");
  assert.equal(safeInternalRedirect("x".repeat(2049), origin), "/");
});

test("falls back safely for invalid origins and empty input", () => {
  assert.equal(safeInternalRedirect("/dashboard", "not a url"), "/");
  assert.equal(safeInternalRedirect("", origin), "/");
  assert.equal(safeInternalRedirect(null, origin), "/");
});
