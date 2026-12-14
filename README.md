# one2app

**one2app is a WhatsApp-first, Flutter-based business operating system for MSMEs.** The Flutter app is the primary mobile workspace, WhatsApp is the conversational operations channel, and the Next.js web ERP is the management companion.

The product must have one identity, one organization/tenant boundary, one set of business rules and one durable source of truth. Flutter, WhatsApp and web must call the same governed business services; they must not implement separate versions of inventory, invoices, orders, finance or approvals.

## Product surfaces

- **Flutter mobile app (primary):** conversational workspace, ERP screens, approvals, dashboards, offline-safe operations and local data capabilities.
- **WhatsApp (native channel):** customer and supplier conversations, orders, business commands, notifications, interactive flows and approval requests.
- **Next.js web ERP (companion):** administration, detailed management, configuration and reporting.

The Flutter and WhatsApp source projects are being consolidated into this repository. Their presence in uploaded source archives does not mean they are already integrated into the current GitHub tree.

## Current GitHub repository contents

The current `main` branch contains the Next.js 15 / React 19 / TypeScript web application, Supabase integration, commerce and CRM foundations, capability registry, SQL migrations, tests and deployment/security documentation.

Implemented web slice includes:
- Supabase authentication and organization workspaces.
- Seller storefront and catalogue management, public catalogue discovery and buyer enquiries.
- Order requests, seller fulfilment, delivery handoff and buyer order tracking.
- CRM lead list and pipeline widgets.
- Integrity-checked 10,000-record capability catalogue and metadata discovery.
- Fail-closed capability/tool foundations. Production tool execution and external integrations are not enabled.

Not yet integrated in this repository: the Flutter mobile application, production WhatsApp Business integration, full accounting/GST, complete inventory/procurement workflows, and production MCP/provider integrations. See `docs/PROJECT-SOURCE-INVENTORY.md` and `docs/PRODUCTION-READINESS.md`.

## Stack currently in this repository

- Next.js 15 App Router, React 19 and TypeScript
- Supabase Auth, PostgreSQL, Row Level Security and SQL RPCs
- Upstash Redis for shared rate limiting where configured
- AI SDK / OpenAI provider abstraction for the current read-oriented ERP assistant
- Sequential Supabase migrations in `supabase/migrations`
- Node regression tests in `tests`

## Local web development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Provider credentials must remain server-side. Never expose a Supabase service-role key or model/payment provider secret through a `NEXT_PUBLIC_*` variable or the Flutter app.

## Validation commands

```bash
npm test
npm run check:migrations
npm run check:tenant-security
npm run validate:capabilities -- lib/tools/registry/data/capabilities_10000.jsonl
npm run typecheck
npm run lint
npm run build
```

These commands are not represented as passing unless actually run. Migration preflight checks do not execute SQL. Apply migrations to staging and verify RLS/RPC behavior before production rollout.

## Release and security boundary

The current commerce slice supports storefronts, enquiries, order requests, seller fulfilment and buyer tracking. Order requests do not collect or verify payment, reserve stock, or book a courier. Catalogue presence is not executable authority. Capability dispatch remains dry-run/fail-closed until verified handlers, identity binding, scopes, approvals, idempotency and durable audit are implemented.

The repository is public. Do not commit secrets, customer data, private signing keys, production exports or sensitive operational configuration.

See [Repository cleanup](./docs/REPOSITORY-CLEANUP.md), [Source inventory](./docs/PROJECT-SOURCE-INVENTORY.md), [Implementation plan](./docs/IMPLEMENTATION-BATCH-PLAN.md), [Production readiness](./docs/PRODUCTION-READINESS.md), [Security](./SECURITY.md) and [Vercel deployment](./VERCEL_DEPLOYMENT.md).
