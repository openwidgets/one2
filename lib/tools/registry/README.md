# Capability registry integration

The canonical source catalog is supplied in the one2-tools archive at:

`one2-merged-work/internal/registry/data/capabilities_10000.jsonl`

The source contains 10,000 JSONL records. Its SHA-256 and the validation summary are recorded in `source-manifest.json`.

## Import location

When the source data is added to this repository, preserve it byte-for-byte at:

`lib/tools/registry/data/capabilities_10000.jsonl`

Do not manually edit, re-key, or regenerate the source catalog during import. Keep any app-specific enrichment in separate files so the upstream data can be verified against its recorded checksum.

## Validate

From the repository root:

```bash
npm run validate:capabilities -- lib/tools/registry/data/capabilities_10000.jsonl
npm test
```

The validator checks JSONL parsing, required fields, risk tiers, JSON Schema object shape, unique slugs and IDs, contiguous IDs, the expected 10,000-record count, and explicit mapping for every referenced widget slug.

## Widget mapping

`../widget-map.json` is deliberately explicit. Only exact component matches are marked `implemented`; unresolved widget slugs remain `pending`. A pending widget must not be silently routed to a visually similar but semantically different component.

## Important boundary

Catalog metadata is descriptive, not executable authority. The optional `hash_sig` field is retained for source compatibility only. It must never be treated as proof of caller identity, authorization, approval, or permission to execute a capability.
