# one2 — Next.js web application and API

This repository contains the Next.js 15 / React 19 / TypeScript application for **one2** (`one2.app`). The current product includes Supabase authentication and organization workspaces, seller storefront and catalog management, public catalog discovery, buyer enquiries, order requests, seller fulfilment, delivery handoff, and private buyer order tracking.

The repository also contains the checksum-verified 10,000-record one2.tools capability catalog and its metadata-only registry/search foundation. The catalog is data, not executable authority. Capability execution, approval workflows, production widgets, MCP/OAuth, and external provider integrations are not yet enabled.

## Hosting

**Primary deployment target: Vercel.** Import this repository into Vercel, select the Next.js framework preset, and use the repository root as the project root. See [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md).

There is currently no Dockerfile in this repository. Container deployment is not a supported release path yet.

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

## Scope and release boundary

The current commerce slice supports published seller storefronts, seller catalog management and discovery, buyer enquiries, order requests, seller-side order and delivery status, and private buyer tracking. Order requests do not collect or verify payment, reserve stock, or book a courier.

The capability registry currently supports integrity-checked catalog loading and metadata search only. All 12 widget mappings remain pending. It does not execute tools or grant permissions. MCP/OAuth, external messaging/payment integrations, webhook processing, and the full agent execution/approval platform remain future work.

Buyer demand broadcast, seller analytics, messaging/negotiation, checkout, PayU Split Settlements, UPI verification, courier booking/tracking, GST filing, secure P2P and blockchain anchoring also remain future work.

See [PRODUCTION-READINESS.md](./docs/PRODUCTION-READINESS.md), [SECURITY.md](./SECURITY.md), and [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md) before launch.

## Repository visibility

This repository is currently public. Do not commit secrets, customer data, private signing keys, production exports or sensitive operational configuration. Review all source and dependency exposure before making the repository public long-term. Consider changing visibility to private before production if the project no longer needs public runners.
