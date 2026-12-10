import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../supabase/migrations/0060_one2_storefront_enquiries.sql", import.meta.url), "utf8").toLowerCase();

test("enquiry migration restricts anonymous access to inserts", () => {
  assert.match(sql, /enable row level security/);
  assert.match(sql, /force row level security/);
  assert.match(sql, /grant insert \(organization_id, storefront_slug, buyer_name, buyer_contact, message, status\)[\s\S]*to anon, authenticated/);
  assert.doesNotMatch(sql, /grant select[^;]*to anon/);
  assert.match(sql, /for insert to anon, authenticated[\s\S]*status = 'new'[\s\S]*p\.is_published = true/);
});

test("seller reads and status updates require organization roles", () => {
  assert.match(sql, /for select to authenticated[\s\S]*has_org_role\(organization_id, array\['owner','admin','manager','member'\]\)/);
  assert.match(sql, /for update to authenticated[\s\S]*has_org_role\(organization_id, array\['owner','admin','manager'\]\)/);
  assert.match(sql, /check \(status in \('new','contacted','closed'\)\)/);
});
