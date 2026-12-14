# one2app — Consolidated Source Inventory

**Product direction:** Flutter-first, WhatsApp-native business software for MSMEs, with the Next.js web ERP as a management companion.

**GitHub baseline reviewed:** `openwidgets/one2`, branch `main`, commit `f61ba81fb2022ecac08f900651706a920b1ea2e2`. The tree contains 122 tracked files and 62 directories at this baseline. This count describes GitHub only; it does not count the uploaded source archives.

## 1. Current GitHub destination

| Area | Present in GitHub | Disposition |
|---|---|---|
| Next.js web app | Yes | Retain as the web management companion |
| Supabase auth and organization context | Yes | Keep as the initial identity/tenant boundary; verify live behavior |
| Storefront, catalogue, enquiries and buyer/seller order flows | Yes | Retain and expand |
| Delivery handoff and buyer tracking | Yes | Retain |
| CRM lead list and pipeline | Yes | Expand into complete CRM domain |
| 10,000-record capability catalogue | Yes | Keep as metadata; not executable authority |
| Tool dispatcher and runtime policy | Yes; dry-run/fail-closed | Keep disabled for production writes until controls are verified |
| Approval/audit primitives | Yes | Extend to durable persistence and reviewer authorization |
| SQL migrations | Yes; destination chain through 0066 | Preserve history; reconcile source schemas in the planned database phase |
| Flutter application | No integrated Flutter project in this GitHub tree | Consolidate from uploaded archives |
| Production WhatsApp adapter | No | Consolidate and secure from uploaded sources |
| Production MCP/provider integrations | No | Selectively reuse after security and tenant-boundary review |

## 2. Uploaded source groups and intended reuse

The following are source inputs, not independent products to deploy alongside one2app.

- **Kanmani ERP + Flutter source (Batch 32):** primary reference for ERP domain breadth and the existing Flutter client. Reuse screens and domain logic after API, auth, tenant and dependency review.
- **Agentic ERP snapshots (including Batch 97):** reference implementations for ERP services, finance, inventory, procurement, sales, approvals and agent foundations. Compare versions and avoid duplicate imports.
- **WhatsApp ERP batches:** conversational Flutter experience, WhatsApp flows, business tools, RBAC, audit, BOM/job-work and vault foundations. Compare batch revisions; do not count repeated revisions as separate features.
- **P2P OS:** offline agent, local ledger, peer-to-peer and synchronization capabilities. Integrate only where they fit the mobile trust and sync model.
- **one2-tools:** capability catalogue, MCP, widget and engine source. The 10,000-record catalogue is already in GitHub; other components require selective review.
- **Other ERP, CRM, tax and cognitive archives:** use as reference for connectors, graph, tax worksheets, workflow and agent patterns. Do not add competing app shells, identity systems, databases or deployment stacks.

Archive file counts are not additive measures of completion. Repeated snapshots, duplicate paths, generated output, prototypes and scaffolds must be deduplicated and assessed before merging.

## 3. Canonical architecture

1. **One product:** one2app. Legacy names may remain only where required for compatibility.
2. **Flutter is the primary mobile workspace.** Integrate existing Flutter sources; do not create a replacement app before comparing them.
3. **WhatsApp is a first-class channel.** It shares identity, permissions, workflows and business services with Flutter and web.
4. **Next.js is the web management companion,** not the sole product experience.
5. **One identity and tenant boundary:** resolve organization membership and roles from verified server-side identity; never trust model/client-supplied tenant or role claims.
6. **One durable source of truth:** PostgreSQL/Supabase remains the intended shared data layer; do not deploy imported databases in parallel.
7. **One governed execution path:** UI, agents, WhatsApp, MCP, widgets and automations use shared domain services with authorization, approvals, audit and idempotency.
8. **Selective reuse:** import only after dependency, tenancy, security, data ownership and test review.
9. **No premature side effects:** payments, tax filing, messaging, webhooks and autonomous writes stay disabled or approval-gated until their controls are implemented and verified.

## 4. Cleanup and integration rules

- Keep the current working web app and migrations intact while integrating mobile/channel sources.
- Preserve source provenance for imported modules.
- Do not commit secrets, production data, build output, dependency caches, duplicate snapshots or unreviewed migrations.
- Do not delete a module solely because it appears unused; first check imports, routes, tests, workflows and external contracts.
- Every integrated feature needs an owner, canonical API/domain contract, tenant scope, tests and a maturity label.
- Update this inventory when a source archive is merged or a module is retired.
