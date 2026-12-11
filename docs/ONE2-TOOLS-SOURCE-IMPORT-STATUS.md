# one2.tools source import status

## Catalog

The original catalog is present in the supplied archive at:

`one2-merged-work/internal/registry/data/capabilities_10000.jsonl`

The source was inspected locally and validated as 10,000 JSONL records, 10,000 unique slugs, contiguous IDs 1–10,000, 17 modules, 100 engines, and 12 widget slugs. Its exact size is 10,646,294 bytes and SHA-256 is `88a987a4aa63a0a95a0c06ba68e6b05e1b5a362cc3f5064c850ec9159efb4c11`.

**Import status: not committed.** The manifest intentionally remains `imported_into_repository: false`. Do not change that flag until the original file is copied byte-for-byte into `lib/tools/registry/data/capabilities_10000.jsonl` and the importer verifies the pinned size and hash.

From a local clone, extract the original JSONL file from the supplied ZIP and run:

```bash
npm run import:capabilities -- /absolute/path/to/capabilities_10000.jsonl
```

Then commit the generated catalog and updated manifest. Do not reconstruct or regenerate the data from summary statistics.

## Widget source audit

The archive contains 16 React widget files. All 16 use the same prototype pattern:
- Read a generic `window.openai.toolOutput` payload.
- Render that payload as JSON rather than a domain-specific widget.
- Call `one2_execute` through `invokeConfirmTool` when the user clicks a generic confirmation button.
- The bridge returns `{ status: "simulated_confirm", ... }` when the host tool is unavailable, while the component still changes its label to `Confirmed & Dispatched`.

That is not a verified execution contract and can falsely imply that a real external action occurred. Therefore none of these prototype shells is copied into the production app or marked as implemented. The widget map keeps all 12 catalog widget slugs pending until a real, tenant-scoped server action and an actual widget UI contract are implemented.

## Other source files deliberately excluded

The source archive also contains Go/MCP/OAuth handlers, webhook handlers, SQL migrations and seeders, and deployment configuration. They remain excluded from this integration pass because the existing application owns auth, tenant isolation, database schema, API routing, and deployment. Import each only after its own contract review; do not overlay the source application's root files or migrations.

## Current state

- Registry contracts, validation, checksum-pinned importer, loader, metadata search, and authenticated discovery endpoint are in `main`.
- The source catalog data file is still outstanding.
- All 12 widget mappings are pending.
- Go/MCP/OAuth, webhook, SQL, and deployment files remain excluded.
- CI and database work remain deferred until the user requests them.
