# Capability catalogue integration

## Decision

The existing Next.js application remains the one2.app product shell and source of truth for user identity, workspace membership, authorization and application data. The supplied capability catalogue archive is an upstream source, not a second application to deploy.

Integration is additive. Existing ERP, seller, buyer, catalogue and order routes must remain operational. Do not copy a source archive's root app, package manifest, Next.js configuration, deployment configuration or SQL migrations over existing files.

## Target boundaries

| Area | Owning layer | Integration rule |
| --- | --- | --- |
| Product UI and user sessions | Existing Next.js app | Extend existing routes and components; do not introduce a second root app. |
| Workspace identity and authorization | Existing Supabase/Auth and server-side policy | Resolve tenant identity from the authenticated session. Never trust a client-supplied tenant identifier. |
| Capability catalogue | Tools registry module | Canonical 10K catalogue is committed and checksum-verified. Keep source data independent from execution. |
| Widgets | Existing Next.js UI | Port individually after domain, accessibility and security review. Two CRM widgets are implemented; ten catalogue slugs remain pending. |
| Tool execution | Server-side application boundary | All calls pass through authenticated, tenant-scoped authorization and audit logging. |
| MCP and OAuth | Dedicated integration boundary | No sandbox identity, fallback signing secret, unauthenticated execution or unvalidated redirect URI. |
| External webhooks | Existing API boundary initially | Verify signatures fail-closed, validate payloads and enforce event idempotency. |
| Database | Existing Supabase project | Reconcile schemas and RLS before adding migrations or seeding data. |

## Canonical capability contract

The source catalogue records include identifiers, slugs, module and engine metadata, title, description, risk tier, approval requirement, widget slug, tags and input schema. The app-facing contract is defined in `lib/tools/contracts.ts`. Preserve source slugs as stable capability identifiers.

The authenticated metadata-only endpoint is `GET /api/tools/capabilities`. It requires verified organization membership, applies per-user rate limiting, bounds query inputs, disables caching and does not execute a capability. Catalogue presence is not executable authority.

## Security invariants

1. Workspace identity is derived on the server from the authenticated principal and membership record.
2. Every capability lookup and execution is scoped to that workspace and caller permissions.
3. A client may request an operation, but cannot grant itself approval or provide authoritative tenant identity.
4. Mutating or high-risk operations require an explicit server-validated approval decision.
5. Execution results and failures are auditable without logging secrets or unnecessary personal data.
6. Missing webhook secrets, invalid signatures, expired tokens and unknown tenants fail closed.
7. No production path may silently fall back to reviewer/demo tenants or development signing keys.
8. Registry metadata is not executable code. Inputs must be validated against a trusted schema before dispatch.
9. No API may report a successful dispatch unless the downstream operation actually completed and its result was verified.

## Integration sequence

The consolidated implementation sequence is tracked in `docs/IMPLEMENTATION-BATCH-PLAN.md`. Capability execution, MCP, widgets, provider adapters, webhook processing and database reconciliation are separate batches with their own security and test gates.
