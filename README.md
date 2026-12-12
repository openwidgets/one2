# one2.app

The unified one2.app repository contains the web application, APIs, commerce workflows, CRM foundation, tenant/workspace services, security controls and capability catalogue. All source projects are being consolidated into this product; no separate legacy applications are part of the target architecture.

## Current implementation

- Next.js 15 App Router, React 19 and TypeScript.
- Supabase Auth/PostgreSQL integration and organization workspaces.
- Seller storefront and catalogue management, public catalogue discovery, buyer enquiries, order requests, seller fulfilment, delivery handoff and private buyer order tracking.
- CRM lead list and pipeline widgets backed by organization-scoped enquiry APIs.
- Integrity-checked 10,000-record capability catalogue with metadata search and discovery.
- Fail-closed tool registry, runtime policy and approval/audit primitives. Tool execution remains dry-run until verified handlers, identity binding, scopes and approvals are implemented.
- Sequential Supabase migrations currently extend through 0066.

## Hosting

**Primary deployment target: Vercel.** Import this repository, select the Next.js framework preset and use the repository root. See [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md).

## Stack

- Next.js 15 App Router, React 19 and TypeScript
- Supabase Auth, PostgreSQL, Row Level Security and SQL RPCs
- Upstash Redis for shared rate limiting where configured
- AI SDK / OpenAI provider abstraction for the current read-oriented ERP assistant
- Sequential Supabase migrations in `supabase/migrations`
- Node regression tests in `tests`

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Provider credentials must remain server-side. Never expose a Supabase service-role key or model/payment provider secret through a `NEXT_PUBLIC_` variable or the Flutter app.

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

These are local validation commands; no claim is made that they have been run in this environment. Migration preflight checks numbering and basic DDL shape; it does not execute SQL. Apply migrations to a staging Supabase project and verify RLS/RPC behavior before production rollout.

## Release boundary

The current commerce slice supports published seller storefronts, seller catalogue management and discovery, buyer enquiries, order requests, seller-side order and delivery status, and private buyer tracking. Order requests do not collect or verify payment, reserve stock, or book a courier.

The CRM lead-list and pipeline widgets are implemented. The 10,000-record capability catalogue supports integrity-checked loading and metadata search; catalogue presence is not executable authority. The remaining catalogue widgets are pending. Tool execution, full agent workflows, MCP/OAuth, external messaging/payment integrations and webhook processing remain future work.

GST filing, payroll, full accounting, procurement, inventory ledger, Flutter integration, website management, Google UCP, Meta commerce, Google Business Profile and autonomous marketing are in the consolidated implementation plan, not claimed as complete.

See [PROJECT-SOURCE-INVENTORY.md](./docs/PROJECT-SOURCE-INVENTORY.md), [IMPLEMENTATION-BATCH-PLAN.md](./docs/IMPLEMENTATION-BATCH-PLAN.md), [PRODUCTION-READINESS.md](./docs/PRODUCTION-READINESS.md), [SECURITY.md](./SECURITY.md) and [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md).

## Repository visibility

This repository is currently public. Do not commit secrets, customer data, private signing keys, production exports or sensitive operational configuration. Review all source and dependency exposure before production.
