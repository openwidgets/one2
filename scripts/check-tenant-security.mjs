import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const migrationDir = join(process.cwd(), "supabase", "migrations");
const files = readdirSync(migrationDir).filter((name) => name.endsWith(".sql")).sort();
const sql = files.map((name) => readFileSync(join(migrationDir, name), "utf8")).join("\\n");
const errors = [];
const externalDependencies = [];
const tables = new Map();

for (const match of sql.matchAll(/create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?(?:public\\.)?([a-z_][a-z0-9_]*)\\s*\\(([\\s\\S]*?)\\n\\s*\\);/gi)) {
  tables.set(match[1].toLowerCase(), match[2]);
}

const rlsTables = new Set();
for (const match of sql.matchAll(/alter\\s+table\\s+(?:if\\s+exists\\s+)?(?:public\\.)?([a-z_][a-z0-9_]*)\\s+enable\\s+row\\s+level\\s+security/gi)) {
  rlsTables.add(match[1].toLowerCase());
}
for (const match of sql.matchAll(/foreach\\s+[a-z_][a-z0-9_]*\\s+in\\s+array\\s+array\\s*\\[([^\\]]+)\\]/gi)) {
  for (const table of match[1].matchAll(/'([a-z_][a-z0-9_]*)'/gi)) rlsTables.add(table[1].toLowerCase());
}

const policyTables = new Set();
for (const match of sql.matchAll(/create\\s+policy\\s+[\\s\\S]*?\\bon\\s+(?:public\\.)?([a-z_][a-z0-9_]*)\\s+for\\s/gi)) {
  policyTables.add(match[1].toLowerCase());
}
for (const match of sql.matchAll(/foreach\\s+[a-z_][a-z0-9_]*\\s+in\\s+array\\s+array\\s*\\[([^\\]]+)\\]([\\s\\S]*?)(?=end\\s+loop)/gi)) {
  if (/create\\s+policy/i.test(match[2])) {
    for (const table of match[1].matchAll(/'([a-z_][a-z0-9_]*)'/gi)) policyTables.add(table[1].toLowerCase());
  }
}

const tenantTables = [...tables.entries()]
  .filter(([, body]) => /\\borganization_id\\s+uuid\\b/i.test(body))
  .map(([name]) => name);

for (const table of tenantTables) {
  if (!rlsTables.has(table)) errors.push(`${table}: organization-scoped table does not have detectable RLS enablement`);
  if (!policyTables.has(table)) errors.push(`${table}: no detectable policy declaration or dynamic policy loop`);
}

for (const fn of ["is_org_member", "has_org_role"]) {
  const definition = new RegExp(`create\\\\s+or\\\\s+replace\\\\s+function\\\\s+public\\\\.${fn}\\\\b`, "i");
  if (!definition.test(sql)) {
    const referenced = new RegExp(`public\\\\.${fn}\\\\s*\\\\(`, "i").test(sql);
    if (referenced) externalDependencies.push(`${fn}: referenced by these migrations but defined outside this repository's current migration slice; verify its live definition and pinned search_path before applying migrations`);
    continue;
  }
  const pinned = new RegExp(`create\\\\s+or\\\\s+replace\\\\s+function\\\\s+public\\\\.${fn}\\\\b[\\\\s\\\\S]*?set\\\\s+search_path\\\\s*=\\\\s*''`, "i");
  if (!pinned.test(sql)) errors.push(`${fn}: helper function definition does not visibly pin search_path to an empty path`);
}

console.log(`Tenant security preflight: ${tables.size} tables inventoried, ${tenantTables.length} organization-scoped tables, ${rlsTables.size} RLS-enabled tables, ${policyTables.size} policy-covered tables.`);
for (const dependency of externalDependencies) console.warn(`External prerequisite: ${dependency}`);
if (errors.length) {
  console.error("Static tenant security preflight found issues:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log("Static tenant security checks passed for policies detectable in this migration slice. External helper definitions and live RLS behavior remain unverified.");
}
