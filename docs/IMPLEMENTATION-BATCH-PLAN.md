# one2.app — Consolidated Implementation Batches

**Plan version:** 1.0  
**Destination:** `openwidgets/one2`, branch `main`  
**Delivery rule:** Incremental batches committed to the same repository. Do not wait for CI after every batch; run consolidated validation in the final hardening/release phase. Do not perform database migration reconciliation until Batch 31.

## Batch plan

| Batch | Scope | Main deliverable / exit condition |
|---:|---|---|
| 01 | Source inventory and architecture | Complete source register, reuse decisions, unified architecture and this batch plan. |
| 02 | Product naming and repository normalization | One2.app naming, clean module boundaries, source provenance and no separate product identity. |
| 03 | Application shell and navigation | Responsive one2.app header, workspace selector and active-state navigation for existing routes. Permission-aware menu visibility follows the access matrix in Batch 04. |
| 04 | Identity, tenancy and access control | Hardened same-origin auth redirects and cookie API mutations; added route-inventory authorization regression tests. Existing Supabase user verification, organization membership and manager permission checks are covered. Live RLS verification remains pending. |
| 05 | Shared domain contracts and service layer | Canonical IDs, money/date/status types, validation, service conventions and audit hooks. |
| 06 | CRM core | Companies, contacts, leads, conversion, deals, pipelines, activities, tasks and timeline. |
| 07 | CRM advanced workspace | Notes, files metadata, tickets, products/line items, quotes, subscriptions, custom fields/objects and associations. |
| 08 | ERP organization and master data | Legal entities, branches, fiscal settings, customers, suppliers, products, units, warehouses and tax profiles. |
| 09 | Sales and order management | Quotes, sales orders, pricing, discounts, fulfilment commitments, returns and credit/debit notes. |
| 10 | Commerce and customer storefront | Public catalogue/storefront, inquiry commerce, buyer requests, seller inbox, order tracking and customer portal. |
| 11 | Inventory and warehouse | Stock ledger, reservations, receipts, transfers, cycle counts, replenishment and valuation foundations. |
| 12 | Procurement and supplier operations | Requisitions, purchase orders, approvals, goods receipt, supplier invoices and supplier performance. |
| 13 | Finance and accounting | Chart of accounts, journals, receivables/payables, credit/debit, payment records, reconciliation and financial controls. |
| 14 | GST, tax and compliance | GST/e-invoice workflows, tax clients/engagements, versioned jurisdiction rules, worksheets, filing records and review controls. |
| 15 | HR, leave and payroll | Employee lifecycle, attendance, leave, payroll calculations, payslips, statutory configuration and approvals. |
| 16 | Projects, tasks and field service | Projects, Gantt/dependencies, timesheets, work orders, dispatch, field visits and service reports. |
| 17 | Documents and records | Secure file upload/download, metadata, scanning, access controls, retention and document workflows. |
| 18 | Communications and collaboration | Email/calendar adapters, WhatsApp Business, notifications, templates, conversations and customer/employee messaging. |
| 19 | Website and digital presence | Website/content management, inquiry capture, SEO/AEO foundations, website-to-MCP and content publishing workflow. |
| 20 | Business listings and local presence | Google Business Profile workflows, listing sync, review/lead capture and permissions. |
| 21 | Commerce channels and agent discovery | Google UCP, Meta commerce/catalogue integration and channel-specific product/order synchronization. |
| 22 | Flutter customer mobile app | Integrate existing Flutter app with stable one2.app APIs, auth, customer commerce, orders and notifications. |
| 23 | Flutter employee/field app | Employee experience, attendance/leave, assigned tasks, field service, offline-safe capture and sync. |
| 24 | Cognitive and AI agent runtime | Intent routing, model selection, agent runs, tool planning, context and human checkpoints. |
| 25 | Capability catalogue and widget library | Canonical 10,000-capability catalogue, 100 engines, widget taxonomy, schemas, search and maturity metadata. |
| 26 | Governed tools, MCP and Apps SDK | Shared tool execution, MCP server/client, Apps SDK widgets, scopes, approvals, audit and safe connector invocation. |
| 27 | Workflow, scheduler and event platform | Durable workflows, event triggers, schedules, retries, leases, idempotency, dead letters and replay controls. |
| 28 | Business graph, knowledge and memory | Tenant/permission-scoped graph relationships, semantic retrieval, knowledge ingestion and retention-aware agent memory. |
| 29 | Analytics, reporting and autonomous marketing | Operational/financial reports, dashboards, forecasting, lead scoring, campaign insights and approval-gated marketing automation. |
| 30 | Integrations and developer platform | Provider registry, OAuth connections, API keys/scopes, REST/OpenAPI, webhooks, import/export and integration health. |
| 31 | Database reconciliation | Compare all source schemas, choose canonical entities, create ordered destination migrations, backfills, rollback and tenant-isolation tests. No imported migration is run before review. |
| 32 | Security, reliability and production hardening | Threat review, rate limits, secrets, observability, backups/restore, DR, retention/deletion, performance and operational runbooks. |
| 33 | Final validation and release | Full typecheck/lint/unit/integration/E2E/build, migration rehearsal, mobile builds, security checks, deployment configuration and production readiness sign-off. |

## Delivery approach

- Each batch is a small, reviewable change set in `openwidgets/one2` on `main`, with a clear commit message and read-back verification.
- Preserve existing working features; extend rather than rewrite.
- Keep the app deployable where practical, but defer the full CI/build gate until the final validation batch as requested.
- Do not claim checks passed unless actually executed.
- No separate legacy app names or independent deployments in the finished product.
- Source projects that contain parallel auth, database, MCP or workflow runtimes contribute reusable logic only; the destination owns the production boundary.
- Consequential operations (money movement, tax filing, external messaging, destructive changes and autonomous writes) require verified identity, explicit authorization, approval where configured, idempotency and audit.
- Tax outputs remain worksheets/review aids until jurisdiction-specific official rules, effective dates, reviewer sign-off and golden tests are present.
- The Flutter application remains in scope as one2.app's native mobile client.
- Database schema reconciliation is deliberately reserved for Batch 31, after the domain inventory and service contracts are stable.

## Current status

- Batch 01: complete — source inventory and architecture recorded.
- Batch 02: complete — product naming and repository terminology normalized.
- Batch 03: complete — unified header, workspace selector and responsive route navigation added.
- Batch 04: implementation complete — safe auth redirects, strict Origin checks for cookie-authenticated API mutations, and API authorization boundary regression tests. Full tests/build and live Supabase RLS verification remain for final validation.
- Batch 05: next — shared domain contracts and service layer.
- Batches 06–33: not started.
