# one2.tools archive inventory and import decisions

This document records the source-level disposition of the supplied `one2-tools-combined(1).zip`. The archive contains 83 entries (19,440,265 uncompressed bytes), including the canonical 10,646,294-byte capability catalog.

## Importable source data

| Source | Disposition |
| --- | --- |
| `internal/registry/data/capabilities_10000.jsonl` | Canonical source data; committed byte-for-byte at `lib/tools/registry/data/capabilities_10000.jsonl`. Source size and SHA-256 verified against the manifest. |
| Capability field definitions and metadata | Represented by `lib/tools/contracts.ts`, validator, manifest, loader, and metadata search. |

## UI source

| Source | Disposition |
| --- | --- |
| `app/ui/widgets/*.tsx` (16 files) | Not ported. They share a generic JSON-output shell and a confirmation bridge that can return simulated dispatch. No production widget is accepted on that basis. |
| `app/ui/widgets/[slug]/page.tsx` | Not ported. Dynamic rendering is tied to the prototype shell and generic execution bridge. |
| `app/ui/lib/openai-bridge.ts` | Not ported. It is part of the prototype execution path, not a safe standalone UI dependency. |
| `app/page.tsx`, `app/layout.tsx`, `app/globals.css` | Not ported. They are a separate app shell and would replace existing product UI/layout/styles. |
| `app/ui/privacy/page.tsx` | Not ported as policy copy. It asserts specific tenant-RLS and model-training practices that must be verified against the deployed product before publication. |
| `app/ui/terms/page.tsx` | Not ported as legal terms. It describes MCP, WhatsApp/Voice automation, and compliance obligations not yet established in this app. |
| `app/ui/support/page.tsx` | Not ported. It publishes a source-project support address and recommends an OAuth reviewer sandbox path; neither is approved for this product. |

## Backend and deployment source

| Source | Disposition |
| --- | --- |
| `api/*.go`, `internal/**/*.go`, `agents/*.go`, `cmd/seed-10k/*.go` | Excluded from the Next.js product shell. Review as a separately deployed service only after its auth, tenant, execution, and approval contracts are established. |
| `workspace/auth/oauth_server.go`, `internal/jwtutil/jwt.go` | Excluded pending a dedicated OAuth/JWT security review and integration contract. |
| `app/api/webhooks/**` | Excluded pending fail-closed signature verification, authenticated tenant resolution, payload validation, and idempotent persistence review. |
| `supabase/migrations/**`, `scripts/seed-10k.ts`, `cmd/seed-10k/**` | Excluded. Database work is intentionally deferred; reconcile existing schema and RLS before importing migrations or seed logic. |
| `next.config.ts`, `vercel.json`, `package.json`, `tsconfig.json`, Tailwind/PostCSS config | Reference only. These are root-level configuration for a separate application and must not overwrite this repository's setup. |
| `plugin-bundle/**`, `.env.production.example`, deployment checklists | Reference only; no credentials, plugin declarations, or deployment assumptions are imported. |

## Completion gates

1. The canonical catalog import is complete and checksum-verified; the manifest records this state.
2. Keep every widget slug pending until a real UI contract and real server-side action exist.
3. Review Go/MCP/OAuth and webhook services independently before integration.
4. Reconcile database schema and RLS only in the deferred database phase.
5. Run final CI and release validation after the integration work is complete.
