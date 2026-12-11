# one2 production readiness and implementation plan

This is a planning and evidence document, not a claim that the application is production-ready. Status reflects repository inspection; live Supabase state, Vercel deployment, external provider credentials, and production traffic have not been verified here.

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
| Capability runtime boundary | Present (Batch 2) | Schema shape and tenant injection helpers are implemented; all execution remains blocked pending dispatcher and approval/audit layers. |
| Production capability execution | Not implemented | Must not claim successful dispatch. |
| Production widgets | 0 of 12 mapped | All widget slugs remain pending. |
| Approval and immutable execution audit | Not implemented | Required before enabling writes or external actions. |
| MCP/OAuth | Not integrated | Source archive implementation is excluded pending security review. |
| WhatsApp/Razorpay provider webhooks | Not integrated | Must fail closed and persist idempotent events. |
| Database baseline and live RLS verification | Deferred | Must complete before production database rollout. |
| CI and release validation | Deferred | Run after implementation batches. |

## Source archive security disposition

Do not copy the source archive's Go, MCP, OAuth, webhook, SQL migration, or seed code directly into production. The archive contains prototype behavior that requires independent replacement or review, including simulated execution confirmations, reviewer-sandbox identity defaults, fallback signing-secret behavior, webhook verification that can be skipped when secrets are absent, and unsafe assumptions about dispatch completion.

The existing Next.js/Supabase application remains the authority for authentication, tenant identity, and permissions.

## Planned batches

1. **Repository reconciliation:** correct stale import documentation, remove invalid dashboard links and dangling scripts, and establish an accurate release-readiness document.
2. **Registry runtime:** cache the verified catalog, validate tenant-required input-schema structure and declared input fields, inject tenant identity only from trusted server context, and block execution under a conservative risk policy. Completed in Batch 2; no capability execution is enabled.
3. **Execution foundation:** implement a real server-side dispatcher with typed outcomes, authorization, timeouts, and safe dry-run semantics.
4. **Approval and audit:** persist approval decisions and immutable execution history; bind approvals to tenant, actor, capability, and input digest.
5. **CRM widgets:** implement lead/pipeline and approval/audit interfaces against real server actions.
6. **Finance widgets:** implement forecast, campaign funnel, quote, and invoice interfaces with validated read/write boundaries.
7. **Operations widgets:** implement messaging preview, voice transcript, calendar slots, and webhook inspection.
8. **MCP/OAuth:** authenticated MCP, real workspace identity, PKCE, strict redirect allowlists, token lifecycle, and no demo fallback.
9. **External integrations:** provider adapters plus fail-closed signature verification, durable event persistence, and idempotent webhook processing.
10. **Application hardening:** commerce retry/idempotency, private response headers, shared rate limits, tenant-boundary coverage, and API reliability.
11. **Database reconciliation:** recover/verify baseline migrations, compare live schema, audit RLS/RPC grants, and prepare safe additive migrations and catalog seeding.
12. **Final release:** reproducible dependency lockfile, complete tests, CI, Vercel configuration, environment review, and deployment validation.

## Release gates

- No widget is marked implemented until both its UI and real server action exist.
- No mutation executes without server-side tenant and permission checks.
- Risky operations require a server-validated approval policy; client flags and catalog metadata alone are insufficient.
- No webhook accepts an event if signature verification is unavailable or invalid.
- No public response exposes private buyer or organization data.
- Database changes are staged only after migration-history and live-schema reconciliation.
- CI and deployment validation are performed as a final release step; they are not used as a reason to block implementation batches.
