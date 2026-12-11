# Capability registry integration

The canonical source catalog is supplied in the one2-tools archive at:

`one2-merged-work/internal/registry/data/capabilities_10000.jsonl`

The source contains 10,000 JSONL records. Its SHA-256 and validation summary are recorded in `source-manifest.json`.

## Import location

Preserve the source data byte-for-byte at:

`lib/tools/registry/data/capabilities_10000.jsonl`

Do not manually edit, re-key, or regenerate the source catalog during import. Keep app-specific enrichment in separate files so the upstream data can be verified against its recorded checksum. The loader deliberately refuses to start while `imported_into_repository` is false.

## Import the source catalog

Place the original JSONL file from the supplied archive in your local checkout, then run:

```bash
npm run import:capabilities -- /absolute/path/to/capabilities_10000.jsonl
```

The importer pins the expected byte count and SHA-256 from `source-manifest.json`, validates every record and widget mapping, refuses to overwrite a different destination catalog, copies the source byte-for-byte, and only then marks the manifest as imported. It writes to `lib/tools/registry/data/capabilities_10000.jsonl`. The source archive itself is not copied into the repository.

## Validate

From the repository root:

```bash
npm run validate:capabilities -- lib/tools/registry/data/capabilities_10000.jsonl
npm test
```

The validator checks JSONL parsing, required fields, risk tiers, JSON Schema object shape, unique slugs and IDs, contiguous IDs, the expected 10,000-record count, and explicit mapping for every referenced widget slug.

## Runtime loader

`loader.mjs` is the server-side loading boundary. It checks the manifest, byte size, SHA-256, record count, unique slugs and IDs, contiguous IDs, required fields, risk tiers, and exact widget-map coverage before returning records. It fails closed on missing or mismatched data and deep-freezes the returned registry. It does not execute capabilities or grant permissions.

## Metadata search

The metadata-only search service is in `search.mjs` and its TypeScript declarations are in `search.d.mts`. The authenticated endpoint is `GET /api/tools/capabilities` with optional `q`, `module`, `limit`, and `organization_id` query parameters. A strict parser rejects unknown or duplicate parameters, non-canonical limits, oversized values, and blank explicit organization IDs before membership lookup or rate limiting. It requires a signed-in user with verified organization membership, is rate-limited per user, returns no-store responses on success and failure, and never executes a capability. Search is intentionally unavailable until the source catalog is imported and passes loader integrity checks.

## Widget mapping

`../widget-map.json` is deliberately explicit. Only exact component matches are marked `implemented`; unresolved widget slugs remain `pending`. A pending widget must not be silently routed to a visually similar but semantically different component.

## Source import status

The original catalog and prototype widget audit are tracked in [`docs/ONE2-TOOLS-SOURCE-IMPORT-STATUS.md`](../../../docs/ONE2-TOOLS-SOURCE-IMPORT-STATUS.md). The 10,000-record JSONL source is not committed yet. All 12 widget mappings remain pending: the archive's 16 React files are generic prototype shells and their confirmation bridge can report a simulated dispatch without executing a real action. Do not mark a widget implemented or the catalog imported until the actual source and production UI/action contracts are present.

## Important boundary

Catalog metadata is descriptive, not executable authority. The optional `hash_sig` field is retained for source compatibility only. It must never be treated as proof of caller identity, authorization, approval, or permission to execute a capability.
