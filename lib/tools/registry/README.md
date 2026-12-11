# Capability registry integration

## Canonical source catalog

The canonical source is preserved byte-for-byte at:

`lib/tools/registry/data/capabilities_10000.jsonl`

The original archive path was `one2-merged-work/internal/registry/data/capabilities_10000.jsonl`. The committed file contains 10,000 records, is 10,646,294 bytes, and matches the pinned SHA-256 in `source-manifest.json`:

`88a987a4aa63a0a95a0c06ba68e6b05e1b5a362cc3f5064c850ec9159efb4c11`

The manifest marks `imported_into_repository: true`. Its notes record verification of the committed Git blob and source bytes.

## Re-import and validate

If the catalog ever needs to be re-imported from the original archive, use the checksum-pinned importer:

```bash
npm run import:capabilities -- /absolute/path/to/capabilities_10000.jsonl
```

The importer pins byte count and SHA-256, validates every record and widget mapping, refuses to overwrite a different destination catalog, copies source bytes unchanged, and updates the manifest only after verification.

Validate the committed source with:

```bash
npm run validate:capabilities -- lib/tools/registry/data/capabilities_10000.jsonl
npm test
```

The validator checks JSONL parsing, required fields, risk tiers, JSON Schema object shape, unique slugs and IDs, contiguous IDs, the expected 10,000-record count, and explicit mapping for every referenced widget slug.

## Runtime loader

`loader.mjs` is the server-side loading boundary. It checks the manifest, byte size, SHA-256, record count, unique slugs and IDs, contiguous IDs, required fields, risk tiers, and exact widget-map coverage before returning records. It fails closed on missing or mismatched data and deep-freezes the returned registry. It does not execute capabilities or grant permissions.

## Metadata search

The metadata-only search service is in `search.mjs` and its TypeScript declarations are in `search.d.mts`. The authenticated endpoint is `GET /api/tools/capabilities` with optional `q`, `module`, `limit`, and `organization_id` query parameters. A strict parser rejects unknown or duplicate parameters, non-canonical limits, oversized values, and blank explicit organization IDs before membership lookup or rate limiting. It requires a signed-in user with verified organization membership, is rate-limited per user, returns no-store responses on success and failure, and never executes a capability.

## Widget mapping

`../widget-map.json` is deliberately explicit. All 12 catalog widget slugs are currently `pending`. The archive's 16 React files are generic prototype shells and their confirmation bridge can report a simulated dispatch without executing a real action. Do not mark a widget implemented until its real UI contract and server-side action are integrated and tested.

## Source import status

See [source import status](../../../docs/ONE2-TOOLS-SOURCE-IMPORT-STATUS.md) and [archive inventory](../../../docs/ONE2-TOOLS-ARCHIVE-INVENTORY.md).

## Important boundary

Catalog metadata is descriptive, not executable authority. The optional `hash_sig` field is retained for source compatibility only. It must never be treated as proof of caller identity, authorization, approval, or permission to execute a capability.
