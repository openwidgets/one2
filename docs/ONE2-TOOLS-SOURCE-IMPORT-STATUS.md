# one2.tools source import status

## Catalog

The canonical source catalog from `one2-merged-work/internal/registry/data/capabilities_10000.jsonl` is committed byte-for-byte at:

`lib/tools/registry/data/capabilities_10000.jsonl`

Verified source properties:

- 10,000 JSONL records and 10,000 unique slugs.
- Contiguous IDs 1–10,000.
- 17 modules, 100 engines and 12 widget slugs.
- Exact size: 10,646,294 bytes.
- SHA-256: `88a987a4aa63a0a95a0c06ba68e6b05e1b5a362cc3f5064c850ec9159efb4c11`.

**Import status: committed and verified.** The source manifest sets `imported_into_repository: true`. The committed Git blob and byte count were checked against the supplied source file. The loader still performs integrity checks at runtime and fails closed on mismatch.

To re-validate the committed catalog:

```bash
npm run validate:capabilities -- lib/tools/registry/data/capabilities_10000.jsonl
```

## Widget source audit

The archive contains 16 React widget files. All 16 use the same prototype pattern:

- Read a generic `window.openai.toolOutput` payload.
- Render that payload as JSON rather than a domain-specific widget.
- Call `one2_execute` through `invokeConfirmTool` when the user clicks a generic confirmation button.
- The bridge returns `{ status: "simulated_confirm", ... }` when the host tool is unavailable, while the component still changes its label to `Confirmed & Dispatched`.

That is not a verified execution contract and can falsely imply that a real external action occurred. None of these prototype shells is copied into the production app or marked as implemented. All 12 widget slugs remain pending until a real, tenant-scoped server action and actual widget UI contract are implemented.

## Other source files deliberately excluded

The source archive also contains Go/MCP/OAuth handlers, webhook handlers, SQL migrations and seeders, and deployment configuration. They remain excluded from this integration pass because the existing application owns auth, tenant isolation, database schema, API routing, and deployment. Import each only after its own contract review; do not overlay the source application's root files or migrations.

## Current state

- The canonical 10,000-record catalog is committed and checksum-verified.
- Registry contracts, validation, importer, loader, metadata search, and authenticated discovery endpoint are in `main`.
- All 12 widget mappings are pending.
- Go/MCP/OAuth, webhook, SQL, and deployment files remain excluded.
- Capability execution, approval workflow, and production widgets remain future implementation work.
- Database reconciliation and CI/final release validation remain deferred.
