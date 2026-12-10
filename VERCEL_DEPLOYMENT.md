# one2 — Vercel deployment guide

Primary production host for the Next.js web application: **Vercel**. The Flutter app remains a separate mobile project. Supabase remains the database, authentication and storage layer.

## 1. Prepare the Git repository

The current repository is public to use standard GitHub-hosted Actions runners. Treat all committed content as public. Never upload `.env.local`, `.env`, provider credentials, service-role keys, payment secrets, private signing keys, customer data or production exports. Consider switching to private before production if public source access is no longer required.

Commit the contents of this application at the repository root so `package.json`, `next.config.ts`, `app/`, `lib/` and `supabase/` are at the top level.

## 2. Import into Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Connect GitHub if it is not already connected.
3. Import the `openwidgets/one2` repository.
4. Framework Preset: **Next.js**.
5. Root Directory: `./` (repository root).
6. Leave Build Command, Install Command and Output Directory at the detected defaults.
7. Set the Production Branch to `main`.
8. Deploy a Preview or initial deployment before attaching the production domain.

Vercel automatically creates Preview deployments for non-production branches and Production deployments from the configured production branch.

## 3. Environment variables

Add these in **Project → Settings → Environment Variables**. Set them separately for Preview and Production; use test/staging credentials for Preview. Redeploy after changing values.

Required for Supabase-backed app features:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or the Supabase publishable key supported by the configured client)

Required only when enabling the relevant server-side AI/rate-limit features:

- `OPENAI_API_KEY`
- `OPENAI_MODEL` (optional; current example default is `gpt-4.1-mini`)
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

Never put service-role keys, OpenAI keys, PayU secrets, or private signing keys in `NEXT_PUBLIC_*` variables. Do not add PayU or blockchain secrets until the corresponding server-side integrations are implemented and reviewed.

## 4. Function region and database location

Vercel's static assets are served through its CDN, but server-side functions execute in a selected region. In **Project → Settings → Functions**, choose the region closest to the Supabase database, not simply the region closest to end users. Confirm the actual Supabase project region and Vercel region availability before selecting.

## 5. Domain setup

1. In Vercel **Project → Settings → Domains**, add `one2.app` and optionally `www.one2.app`.
2. Follow the exact DNS records Vercel displays for the domain's current registrar/DNS provider. Do not guess A, CNAME or nameserver values.
3. Choose the canonical hostname and configure a redirect for the other hostname if desired.
4. Wait for Vercel to verify DNS and provision TLS.
5. Update Supabase Auth Site URL and allowed redirect URLs to the final production origin, including the app's actual auth callback route.

## 6. Database rollout

1. Create/confirm a separate Supabase staging project.
2. Review and apply existing migrations in order if they are not already applied.
3. Review and apply `0059_one2_public_storefronts.sql`.
4. Verify RLS and organization/tenant isolation with at least two test organizations.
5. Only then enable public storefront traffic on production.

Do not assume a static migration preflight proves that SQL has executed successfully. Back up production and test restore before applying production schema changes.

## 7. Release checks

Run locally or in CI before production promotion:

```bash
npm test
npm run check:migrations
npm run typecheck
npm run lint
npm run build
```

Then smoke-test authentication, auth redirects, organization selection, storefront publication, public catalog discovery, protected APIs, rate limiting, logs and error handling. Test tenant boundaries using separate organizations.

## 8. Runtime boundary

Vercel is the host for the Next.js web app and request/response API routes. Do not run always-on P2P relay daemons, persistent queue consumers, blockchain nodes or long-lived local-model services inside ordinary Vercel Functions. Add separate persistent compute (for example a DigitalOcean Droplet) when those services are implemented. Use a managed queue/scheduler or an external worker for background tasks that need durable execution.

## 9. Current implementation boundary

This code package is a deployable foundation, not the finished marketplace lifecycle. It does not yet implement buyer demand broadcast, seller analytics, messaging/negotiation, cart/order creation, PayU Split Settlements, UPI confirmation, refunds/chargebacks, courier booking/tracking, GST filing, secure P2P encryption or blockchain anchoring. The current storefront is catalog/contact oriented and does not take orders or payments.
