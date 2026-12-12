# one2.app — Consolidated Source Inventory

**Purpose:** One product, one application, one identity and authorization boundary, one tenant-scoped source of truth. The uploaded repositories are inputs to this product, not separately deployable products.

**Repository baseline:** `openwidgets/one2`, branch `main`, reviewed at `53c79b1a4c242c2258a4927e8f71f477d43d2781` (115 tracked files).

## 1. Current destination repository

| Area | Current state | Decision |
|---|---|---|
| Next.js application shell and auth screens | Present | Extend; consolidate navigation and real session enforcement |
| Supabase client/server integration and organization context | Present | Keep as the initial identity/data boundary; verify end-to-end |
| Storefront, catalogue, enquiries and buyer/seller order flows | Present | Keep and expand |
| Delivery handoff, order history and buyer tracking | Present | Keep |
| CRM lead list and pipeline widgets | Present | Expand into complete CRM domain |
| Capability registry | 10,000 records imported | Keep canonical data; improve metadata, discovery and governance |
| Tool dispatcher and runtime policy | Present; execution remains dry-run | Keep fail-closed until handlers, identity binding, scopes and approvals are proven |
| Approval/audit primitives | Present | Extend and connect to every consequential write |
| Database migrations | Existing chain through 0066 | Preserve history; reconcile all new schemas only in the dedicated final database batch |
| Tests and production/security documentation | Present | Expand; run consolidated validation at the end as requested |

## 2. Uploaded source inventory and disposition

### A. Kanmani ERP + Flutter source
- Archive: `KanmaniAI_batch32_webhook_security_review.zip`; root `One2Mini/`.
- ERP application: `k98/`; 243 files, broad finance, master data, sales, reports, integrations, procurement, approvals, inventory, knowledge, agents, HR and mobile APIs.
- Mobile application: `apps/mobile/`; existing Flutter app with a Flutter CI workflow and integration notes.
- ERP database source: 58 sequential migrations and 76 test files in the reviewed archive.
- Workflow/MCP runtime: `k98/modules/one2mini-os/`; includes workflow builder/runner, MCP services, finance/CRM/comms integrations, Redis and webhook code.
- Review evidence: Batch 32 report records 157 passing Node tests and static checks for selected TypeScript files and migration/tenant coverage. It does not establish a full production build, live Supabase/RLS verification, or live provider integration.
- **Decision:** Primary source for ERP business-domain coverage and the Flutter mobile client. Port domain logic and UI/API capabilities into the destination architecture; do not blindly copy its migrations or isolated runtime. Bind every action to verified tenant membership and role. Keep unsafe/unverified webhook and voice receivers disabled until secured.

### B. Agentic ERP Batch 96
- Archive: `agentic-erp-batch-96.zip`; nested Next.js 15 / React 19 / TypeScript / Supabase ERP snapshot.
- Covers authentication, organizations/branches, master data, inventory, procurement, sales, finance, approvals, HR, knowledge, reporting, agent chat and integrations.
- Compared with the Kanmani archive: 149 common paths, 118 byte-identical; Kanmani is the more advanced snapshot for integration purposes.
- **Decision:** Treat as historical/reference snapshot, not a second ERP import. Use it to resolve provenance or compare implementation where needed.

### C. Capability catalogue and engines
- Archive: `one2-tools-combined(1).zip`; 10,000 capability records, 100 engines, 17 modules, 12 catalogue widget slugs and 16 TSX prototype widgets.
- The 10,000-record catalogue is already present in the destination repository.
- Source also contains a separate Go/MCP/OAuth/webhook/SQL stack.
- **Decision:** Keep the catalogue and selectively port useful engine/widget logic. Do not introduce a parallel Go server, OAuth identity system or database. Preserve dry-run/fail-closed execution until governance is complete.

### D. Tax and compliance
- Archive: `AEONTAX-main.zip`; CRM foundation, governed agent/tool layer, tax contracts/calculator and selected tax worksheets.
- Tax source explicitly says it has no seeded authoritative country/state rates, brackets, deductions, credits or filing integrations. Imported worksheets are review aids, not completed legal tax engines.
- **Decision:** Absorb tax as a native one2.app domain. Reuse deterministic calculation contracts and worksheet logic with provenance and review limitations. Do not claim jurisdiction-ready tax calculations until official rule sources, effective dates, independent review and golden tests exist.

### E. ERP widget/MCP connector project
- Archive: `oopserp-main (1).zip`; Next.js-hosted MCP and stdio server, capability/widget/connector registries, canonical data contracts and 210 automated tests reported in its implementation status.
- Five connector adapters are represented: Odoo, ERPNext, Salesforce, Zoho and Microsoft 365. The source itself marks the broader canonical model and widget coverage as incomplete.
- **Decision:** Reuse connector interfaces, canonical mapping/test patterns and widget rendering ideas behind one2.app's existing tenant/auth/governance boundary. Do not deploy its standalone OAuth server or duplicate MCP host.

### F. Business graph and Apps SDK widgets
- Archive: `oopsone-main.zip`; business-graph/entity/search/sync APIs, graph-oriented widgets and MCP Apps SDK patterns; includes 11 SQL migration files.
- **Decision:** Reuse graph domain concepts, widget implementations and Apps SDK rendering patterns where useful. Reconcile schemas with the destination tenant model in the final database batch; no second product or database.

### G. Cognitive Fabric
- Archive: `Cognitive Fabric.tar.gz`; 177 archive entries, React/Vite UI and Convex modules for agent runtime, deterministic intent interpretation, model routing/registry, MCP and GenUI.
- **Decision:** Reuse cognitive routing, intent, model-selection and GenUI patterns selectively. Do not add Convex as a second production data/auth stack.

### H. SDSONE
- Archive: `SDSONE — Complete Project Build & Production Hardening (1).tar.gz`; 432 entries. Contains a React/Convex application plus an imported SDSONE package with a separate PostgreSQL MCP/API service, tenant tokens, ERP module inventory, migrations and deployment/security docs.
- The source describes its own shared PostgreSQL source of truth and explicitly warns against maintaining two unsynchronized ERP databases.
- **Decision:** Reuse useful ERP workflows, tenant-token lifecycle and server-side MCP security patterns. Do not deploy its separate web app, Convex backend or independent ERP database alongside one2.app.

### I. OpenEngine
- Archive: `openengine.zip`; small Python prototype with data, graph and engine modules.
- **Decision:** Inspect graph/engine algorithms for selective reuse only. It is not a production backend to deploy.

### J. OOPSCRM requirements note
- File: `oopscrm.txt`.
- Requirements include CRM/lead conversion, employee leave and payroll, GST invoices, procurement, Google UCP, Meta commerce, WhatsApp Business, Google Business Profile, tasks/Gantt, credit/debit, website-to-MCP, inquiry commerce, SEO/AEO, Android customer and field-service apps, autonomous marketing, and continuing Facebook/Instagram marketing.
- **Decision:** Treat this as explicit product scope and map each requirement into the batches below.

## 3. Architecture decisions

1. **One product:** all user-facing modules, routes, documentation and app identity are one2.app.
2. **One web application:** extend the existing Next.js destination rather than deploying source front ends side by side.
3. **One identity/tenant boundary:** use verified user sessions and tenant memberships; never trust caller-supplied tenant or role claims.
4. **One durable source of truth:** reconcile data models and migrations into the destination database; do not run imported migrations blindly.
5. **One governed execution path:** UI, agents, MCP, widgets, connectors and automations call shared domain services and enforce the same authorization, approval, audit and idempotency rules.
6. **Flutter is the native mobile client:** preserve the existing Flutter source and integrate it with stable one2.app APIs; do not create a second mobile product.
7. **Selective reuse, not wholesale merging:** source code is reused only after dependency, tenancy, security, data ownership and test review.
8. **No premature external side effects:** payment, tax filing, messaging, webhooks, autonomous writes and destructive actions remain disabled or approval-gated until their controls are implemented and verified.

## 4. Known cross-cutting gaps

- Verified production authentication and tenant membership enforcement across every route and tool.
- Canonical organization, user, role, branch and permission model.
- Consolidated domain contracts and source-of-truth decisions for duplicate CRM/ERP entities.
- Durable workflow execution, principal binding, approval revalidation, idempotency, retries and audit.
- Secure file bytes/storage, upload scanning, retention and deletion.
- Provider OAuth/secret storage, webhook signatures, replay protection and durable queues.
- Tax jurisdiction rule corpora with official provenance and tests.
- Flutter API contract alignment and mobile release configuration.
- End-to-end observability, backups/restore, rate limits and disaster recovery.
- Final migration reconciliation and live tenant-isolation verification.

## 5. Source handling rules

Do not import secrets, generated build output, caches, duplicate migrations, demo data, placeholder metrics, unverified provider callbacks or code that bypasses authorization. Keep source provenance in code comments or integration notes where useful. Every imported feature must have an owner, domain contract, tenant scope, tests and an explicit maturity state.
