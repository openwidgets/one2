# one2 production readiness and implementation plan

This is a planning and evidence document, not a claim that the application is production-ready. Live Supabase state, Vercel deployment, external provider credentials, and production traffic have not been verified here.

## Current implementation

| Area | Repository status | Release boundary |
| --- | --- | --- |
| Next.js application and Supabase authentication | Present | Deployment configuration and live auth behavior still require verification. |
| Organization workspaces | Present | Reconcile database baseline and live RLS before production sign-off. |
| Seller storefront and catalog management | Present | Exercise against staging database and verify tenant policies. |
| Public discovery and buyer enquiries | Present | Verify rate limits and public endpoint abuse controls. |
| Order requests and seller fulfilment | Present | Does not collect payment or reserve stock. |
| Delivery handoff and buyer tracking | Present in application and migrations 0065–0066 | Live migration/RPC deployment is unverified. |
| Capability catalog | 10,000 records committed and checksum-verified | Metadata only; catalog records are not executable permissions. |
| Capability metadata search | Present | Verified catalog is process-cached; discovery remains metadata-only. |
| Capability runtime boundary | Present | Schema validation and trusted tenant injection are implemented. |
| Capability dispatcher | Present (Batch 3) | Exact-slug handler registry, per-risk permission checks, timeout and typed outcomes exist; HTTP endpoint is dry-run only with no production handlers. |
| Approval and audit primitives | Present (Batch 4) | Approval artifacts bind workspace, actor, capability, risk and input digest; audit records are hash-linked. No durable repository or reviewer API is enabled. |
| CRM lead list and pipeline board | Present (Batch 5) | Uses authenticated, organization-scoped buyer-enquiry APIs; status changes require manager-level server authorization. |
| Production capability execution | Not enabled | No production engine handlers are registered; never claim a catalog action was dispatched. |
| Production widgets | 2 of 12 mapped | Lead list and pipeline board are implemented; remaining widget slugs are pending. |
| Durable approval and immutable audit persistence | Deferred to Batch 11 | Requires database baseline, live schema and RLS reconciliation before additive migrations. |
| MCP/OAuth | Not integrated | Source archive implementation is excluded pending security review. |
| WhatsApp/Razorpay provider webhooks | Not integrated | Must fail closed and persist idempotent events. |
| Database baseline and live RLS verification | Deferred | Must complete before production database rollout. |
| CI and release validation | Deferred | Run after implementation batches. |

## Source archive security disposition

Do not copy the source archive's Go, MCP, OAuth, webhook, SQL migration, or seed code directly into production. Its prototype execution and integration behavior must be independently replaced and reviewed. The existing Next.js/Supabase application remains authoritative for authentication, tenant identity, and permissions.

## Planned batches

1. **Repository reconciliation:** completed in Batch 1.
2. **Registry runtime:** completed in Batch 2. Catalog caching, tenant-required schema validation, trusted tenant injection, and conservative risk policy are in place.
3. **Execution foundation:** completed in Batch 3 as a fail-closed dispatcher and validation-only HTTP endpoint. The endpoint has no production handlers and cannot dispatch actions.
4. **Approval and audit foundation:** completed in Batch 4. Canonical approval scope binding and hash-linked audit record primitives exist; durable repository, reviewer authorization/API, and persistence are deferred until database reconciliation in Batch 11.
5. **CRM widgets:** completed in Batch 5 for the lead list and pipeline board, backed by the existing buyer-enquiry APIs. Approval and audit widgets remain pending until durable approval/audit APIs exist.
6. **Finance widgets:** implement forecast, campaign funnel, quote, and invoice interfaces with validated read/write boundaries.
7. **Operations widgets:** implement messaging preview, voice transcript, calendar slots, and webhook inspection.
8. **MCP/OAuth:** authenticated MCP, real workspace identity, PKCE, strict redirect allowlists, token lifecycle, and no demo fallback.
9. **External integrations:** provider adapters plus fail-closed signature verification, durable event persistence, and idempotent webhook processing.
10. **Application hardening:** commerce retry/idempotency, private response headers, shared rate limits, tenant-boundary coverage, and API reliability.
11. **Database reconciliation:** recover/verify baseline migrations, compare live schema, audit RLS/RPC grants, then add durable approval/audit repositories and prepare safe additive migrations and catalog seeding.
12. **Final release:** reproducible dependency lockfile, complete tests, CI, Vercel configuration, environment review, and deployment validation.

## Release gates

- No widget is marked implemented until both its UI and real server action exist.
- No mutation executes without server-side tenant and permission checks.
- Risky operations require a server-validated approval policy; client flags and catalog metadata alone are insufficient.
- Approval artifacts must be loaded from a trusted durable repository; pure hash validation is not a substitute for authorization or persistence.
- Audit history must use durable append-only storage with protected chain-head integrity before it is treated as immutable.
- No webhook accepts an event if signature verification is unavailable or invalid.
- No public response exposes private buyer or organization data.
- Database changes are staged only after migration-history and live-schema reconciliation.
- CI and deployment validation are performed as a final release step; they are not used as a reason to block implementation batches.
