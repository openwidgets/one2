# Capability registry integration

## Canonical source catalog

The canonical source is preserved byte-for-byte at:

`lib/tools/registry/data/capabilities_10000.jsonl`

The original archive path was `one2-merged-work/internal/registry/data/capabilities_10000.jsonl`. The committed file contains 10,000 records, is 10,646,294 bytes, and matches the pinned SHA-256 in `source-manifest.json`:

`88a987a4aa63a0a95a0c06ba68e6b05e1b5a362cc3f5064c850ec9159efb4c11`

The manifest marks `imported_into_repository: true`.

## Runtime and validation

The verified catalog is loaded by `loader.mjs`, checked against its pinned manifest and widget map, deep-frozen, and cached per server process. The loader also enforces tenant-required input-schema structure.

`runtime-policy.mjs` validates input fields and injects `tenant_id` only from trusted server context. Its risk policy permits only read-tier capabilities without a catalog approval flag; all write, external communication, financial, destructive, or explicitly approval-required capabilities remain blocked.

`dispatcher.mjs` dispatches only to an explicit handler registered under the exact capability slug. It validates the trusted context and input, requires a per-risk permission, bounds handler execution time, aborts cooperatively on timeout, and accepts only bounded JSON-object output. Handler failures are returned without leaking provider exception text.

The authenticated `POST /api/tools/invoke` endpoint currently runs validation-only dry runs. It deliberately supplies an empty handler registry and grants membership users only `capabilities:dry_run`; no HTTP request can execute a catalog capability yet. A dry-run result means input validation completed and explicitly reports `side_effects: false`, not that an action was dispatched. The generic dispatcher can be exercised with test-only handlers, but no production engine adapters are registered.

## Approval and audit foundation

`approval-audit.mjs` provides canonical JSON hashing, short-lived approval-request artifacts, exact workspace/actor/capability/risk/input binding checks, expiry and separation-of-duties validation, and hash-linked audit record construction/verification.

These are pure primitives, not a live approval workflow. An approval is authoritative only when loaded from a trusted durable repository and after the caller has separately enforced reviewer permissions. The hash chain is tamper-evident only when its head and append-only records are durably protected. No approval repository, audit persistence, reviewer API, or execution integration is enabled in this batch.

Database persistence and live schema/RLS reconciliation remain deferred to Batch 11. Until that work is complete, the invocation endpoint remains dry-run only and elevated actions remain blocked.

## Metadata search

The authenticated endpoint is `GET /api/tools/capabilities` with optional `q`, `module`, `limit`, and `organization_id`. It performs metadata discovery only and never executes a capability.

## Widget mapping

All 12 catalog widget slugs remain `pending`. Do not mark a widget implemented until its real UI contract and server-side action are integrated and tested.

## Source archive boundary

Do not copy prototype Go, MCP, OAuth, webhook, SQL migration, or seed code directly into production. Catalog metadata and `hash_sig` are descriptive/source-integrity data, never authorization or execution authority.
