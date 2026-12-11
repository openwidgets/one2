# one2 Tools Platform Integration

## Decision

The Next.js application in this repository remains the product shell and source of truth for user identity, workspace membership, authorization, and application data. The `one2-tools` ZIP is an upstream implementation reference, not a second application to deploy over this repository.

The integration is additive. Existing ERP, seller, buyer, catalog, and order routes must remain operational. Do not copy the ZIP's root `app/`, `package.json`, `next.config.ts`, `vercel.json`, or Supabase migrations over existing files.

## Target boundaries

| Area | Owning layer | Integration rule |
| --- | --- | --- |
| Product UI and user sessions | Existing Next.js app | Extend existing routes and components; do not introduce a second root app. |
| Workspace identity and authorization | Existing Supabase/Auth and server-side policy | Resolve tenant identity from the authenticated session. Never trust a client-supplied tenant identifier. |
| Capability catalog | New tools registry module | Import and validate the ZIP's 10K catalog as data; keep its schema versioned and independent from execution. |
| Widgets | Existing Next.js UI | Port widgets individually after slug mapping and accessibility/security review. |
| Tool execution | Server-side application boundary; Go service may be deployed separately later | All calls pass through authenticated, tenant-scoped authorization and audit logging. |
| MCP and OAuth | Dedicated integration boundary | No sandbox identity, fallback signing secret, unauthenticated execution, or unvalidated redirect URI. |
| External webhooks | Existing Next.js API routes initially | Verify signatures fail-closed, validate payloads, and enforce event idempotency. |
| Database | Existing Supabase project | Reconcile schemas and RLS before adding migrations or seeding the catalog. |

## Canonical capability contract

The ZIP catalog records use these source fields: `id`, `slug`, `module`, `module_title`, `engine_id`, `title`, `description`, `risk_tier`, `requires_approval`, `widget_slug`, `tags`, and `input_schema`.

The app-facing contract is defined in `lib/tools/contracts.ts`. Preserve the source slug as the stable capability identifier. Do not infer that a capability is executable merely because it exists in the catalog. The metadata-only search implementation is in `lib/tools/registry/search.mjs`; the authenticated GET endpoint is `/api/tools/capabilities`. It requires a verified organization membership, applies per-user rate limiting, bounds query/limit inputs, disables caching, and does not execute capabilities. It fails closed while the source catalog is absent or fails integrity checks. The checksum-pinned local import command is `npm run import:capabilities -- /absolute/path/to/capabilities_10000.jsonl`.

## Security invariants

1. Workspace/tenant identity is derived on the server from the authenticated principal and membership record.
2. Every capability lookup and execution is scoped to that workspace and the caller's permissions.
3. A client may request an operation, but cannot grant itself approval or provide authoritative tenant identity.
4. Mutating or high-risk operations require an explicit server-validated approval decision.
5. Execution results and failures are auditable without logging secrets or unnecessary personal data.
6. Missing webhook secrets, invalid signatures, expired tokens, and unknown tenants fail closed.
7. No production path may silently fall back to reviewer/demo tenants or development signing keys.
8. Registry metadata is not executable code. Inputs must be validated against a trusted schema before dispatch.

## Integration sequence

1. Foundation and contracts (this batch).
2. Registry import, schema validation, duplicate detection, and slug mapping. A checksum-pinned importer is available at `scripts/import-capability-registry.mjs`; the 10K source file itself is still awaiting transfer into the repository checkout.
3. Widget porting into the existing application shell.
4. Authenticated capability search and read-only execution path. The metadata search service and authenticated discovery endpoint are now scaffolded; they remain unavailable until the verified catalog is imported.
5. Approval workflow, mutation execution, and audit events.
6. MCP/OAuth integration with real workspace identity.
7. Webhook integration with signature verification and idempotency.
8. Database reconciliation, RLS policies, migrations, and catalog seed.
9. Deployment configuration and final CI/release validation.

## Explicitly deferred

This batch does not import ZIP application routes, Go handlers, OAuth handlers, webhook handlers, SQL migrations, seed scripts, or the 10K data file. It does not change runtime behavior, database state, environment variables, or Vercel configuration. Those changes require their own review and tests in later batches.
