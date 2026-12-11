# one2 Tools Platform Integration

## Decision

The Next.js application in this repository remains the product shell and source of truth for user identity, workspace membership, authorization, and application data. The `one2-tools` ZIP is an upstream implementation reference, not a second application to deploy over this repository.

The integration is additive. Existing ERP, seller, buyer, catalog, and order routes must remain operational. Do not copy the ZIP's root `app/`, `package.json`, `next.config.ts`, `vercel.json`, or Supabase migrations over existing files.

## Target boundaries

| Area | Owning layer | Integration rule |
| --- | --- | --- |
| Product UI and user sessions | Existing Next.js app | Extend existing routes and components; do not introduce a second root app. |
| Workspace identity and authorization | Existing Supabase/Auth and server-side policy | Resolve tenant identity from the authenticated session. Never trust a client-supplied tenant identifier. |
| Capability catalog | Tools registry module | The canonical 10K catalog is committed and checksum-verified. Keep source data independent from execution. |
| Widgets | Existing Next.js UI | Port individually after slug mapping and accessibility/security review. All 12 widget slugs remain pending. |
| Tool execution | Server-side application boundary; Go service may be deployed separately later | All calls pass through authenticated, tenant-scoped authorization and audit logging. |
| MCP and OAuth | Dedicated integration boundary | No sandbox identity, fallback signing secret, unauthenticated execution, or unvalidated redirect URI. |
| External webhooks | Existing Next.js API routes initially | Verify signatures fail-closed, validate payloads, and enforce event idempotency. |
| Database | Existing Supabase project | Reconcile schemas and RLS before adding migrations or seeding the catalog. |

## Canonical capability contract

The source catalog records contain `id`, `slug`, `module`, `module_title`, `engine_id`, `title`, `description`, `risk_tier`, `requires_approval`, `widget_slug`, `tags`, and `input_schema`. The app-facing contract is defined in `lib/tools/contracts.ts`. Preserve source slugs as stable capability identifiers.

The authenticated metadata-only endpoint is `GET /api/tools/capabilities`. It requires verified organization membership, applies per-user rate limiting, bounds query inputs, disables caching, and does not execute a capability. Catalog presence is not executable authority.

## Security invariants

1. Workspace identity is derived on the server from the authenticated principal and membership record.
2. Every capability lookup and execution is scoped to that workspace and caller permissions.
3. A client may request an operation, but cannot grant itself approval or provide authoritative tenant identity.
4. Mutating or high-risk operations require an explicit server-validated approval decision.
5. Execution results and failures are auditable without logging secrets or unnecessary personal data.
6. Missing webhook secrets, invalid signatures, expired tokens, and unknown tenants fail closed.
7. No production path may silently fall back to reviewer/demo tenants or development signing keys.
8. Registry metadata is not executable code. Inputs must be validated against a trusted schema before dispatch.
9. No API may report a successful dispatch unless the downstream operation actually completed and its result was verified.

## Integration sequence

The implementation plan is tracked in `docs/PRODUCTION-READINESS.md`:

1. Repository reconciliation and documentation accuracy.
2. Registry runtime caching, schema validation, trusted tenant context, and risk policy.
3. Real server-side capability execution foundation.
4. Approval workflow and audit history.
5. CRM widgets.
6. Finance widgets.
7. Operations widgets.
8. Authenticated MCP and secure OAuth.
9. External provider adapters and durable idempotent webhooks.
10. Application hardening and commerce reliability.
11. Database/schema/RLS reconciliation.
12. Final CI, deployment, and release validation.

## Explicitly deferred

The catalog data import is complete. This does not import the ZIP's app routes, Go handlers, OAuth handlers, webhook handlers, SQL migrations, seed scripts, or deployment files. It does not change runtime execution behavior, database state, environment variables, or Vercel configuration. Those changes require their own review and tests in later batches.
