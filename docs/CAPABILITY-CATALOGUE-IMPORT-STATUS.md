# Capability catalogue import status

## Catalogue

The canonical 10,000-record source catalogue is committed at:

`lib/tools/registry/data/capabilities_10000.jsonl`

Verified source properties:

- 10,000 JSONL records and 10,000 unique slugs.
- Contiguous IDs 1–10,000.
- 17 modules, 100 engines and 12 widget slugs.
- Exact size: 10,646,294 bytes.
- SHA-256: `88a987a4aa63a0a95a0c06ba68e6b05e1b5a362cc3f5064c850ec9159efb4c11`.

**Import status: committed and verified.** The source manifest sets `imported_into_repository: true`. The loader performs integrity checks at runtime and fails closed on mismatch.

To re-validate the committed catalogue:

```bash
npm run validate:capabilities -- lib/tools/registry/data/capabilities_10000.jsonl
```

## Widget source audit

The archive contains 16 React widget files. The prototype pattern reads a generic host output and calls a generic confirmation bridge. That bridge can return a simulated confirmation when the host tool is unavailable. It is not a verified execution contract and can falsely imply a real external action.

No prototype shell is copied into the production app on that basis.

## Current mapping status

- Implemented: `lead-card-list`, `pipeline-kanban-board`.
- Pending: the other 10 widget slugs.
- The 10,000-record catalogue is data only; it does not grant execution permission.
- Registry contracts, validation, importer, loader, metadata search and authenticated discovery endpoint are in the repository.
- Capability execution and production MCP remain separate implementation work.

## Excluded source files

Standalone Go/MCP/OAuth handlers, webhook handlers, SQL migrations, seeders and deployment configuration remain excluded until their contracts are reviewed against the existing one2.app identity, tenant, database and deployment boundaries.
