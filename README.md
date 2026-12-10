# one2 — Next.js web application and API

This repository contains the Next.js 15 / React 19 / TypeScript web application for **one2** (`one2.app`). It includes the existing ERP foundation and the first public seller storefront and catalog-discovery slice.

## Hosting

**Primary deployment target: Vercel.** Import this repository into Vercel, select the Next.js framework preset, and use the repository root as the project root. Vercel detects the Next.js build automatically. See [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md).

The Dockerfile is retained as an optional future path for persistent compute on DigitalOcean or another host. It is not required by Vercel.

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
npm run typecheck
npm run lint
npm run build
```

A migration preflight checks numbering and basic DDL shape; it does not execute SQL. Apply migrations to a staging Supabase project and verify RLS/RPC behavior before production rollout.

## Scope and release boundary

The included commerce slice supports published seller storefronts, seller catalog management and catalog discovery. It is not the complete one2 commerce network. Buyer demand broadcast, seller analytics, messaging/negotiation, checkout, PayU Split Settlements, UPI verification, courier booking/tracking, GST filing, secure P2P and blockchain anchoring remain future implementation work.

See [PRODUCTION-READINESS.md](./PRODUCTION-READINESS.md), [SECURITY.md](./SECURITY.md), and [VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md) before launch.

## Repository visibility

This repository is currently public to use standard GitHub-hosted Actions runners. Do not commit secrets, customer data, private signing keys, production exports or sensitive operational configuration. Review all source and dependency exposure before making the repository public long-term. Consider changing visibility to private before production if the project no longer needs public runners.
