# Capability catalogue — source inventory and import decisions

This document records the source-level disposition of the supplied capability catalogue archive. It is an input to one2.app, not a separate application.

The archive contains 10,000 capability records, 100 engines, 17 modules, 12 widget slugs and 16 prototype TSX widgets.

## Importable source data

| Source | Disposition |
| --- | --- |
| `capabilities_10000.jsonl` | Canonical source data; committed byte-for-byte at `lib/tools/registry/data/capabilities_10000.jsonl`. Source size and SHA-256 were verified against the manifest. |
| Capability field definitions and metadata | Represented by `lib/tools/contracts.ts`, validator, manifest, loader and metadata search. |

## UI source

| Source | Disposition |
| --- | --- |
| 16 prototype React widgets | Not ported wholesale. They share a generic JSON-output shell and a confirmation bridge that can return simulated dispatch. No production widget is accepted on that basis. |
| Prototype dynamic widget renderer and bridge | Not ported; tied to the prototype shell and generic execution bridge. |
| Separate source app shell and global styles | Not ported; one2.app retains its existing product UI and layout. |
| Prototype privacy, terms and support pages | Not adopted as product policy or legal terms; their claims and contact details are not approved for this product. |

## Backend and deployment source

| Source | Disposition |
| --- | --- |
| Go handlers, engines and standalone MCP server | Excluded from the current Next.js product runtime. Review reusable algorithms and contracts individually; do not add a parallel backend by default. |
| OAuth/JWT implementation | Excluded pending a dedicated security review and integration contract. |
| Webhook handlers | Excluded pending fail-closed signature verification, authenticated tenant resolution, payload validation and idempotent persistence. |
| SQL migrations and seed scripts | Excluded; reconcile the existing schema and RLS before importing database changes. |
| Root app configuration and deployment files | Reference only; do not overwrite the destination app configuration. |

## Current widget mapping

Two catalogue widgets are implemented in one2.app:
- `lead-card-list`
- `pipeline-kanban-board`

The other ten widget slugs remain pending. Each must have a real domain-specific UI contract and a real tenant-scoped server action before it is marked implemented.

## Completion gates

1. Keep catalogue data separate from executable authority.
2. Preserve stable capability identifiers and source provenance.
3. Review each widget and engine individually.
4. Review Go/MCP/OAuth and webhook services independently before any integration.
5. Reconcile database schema and RLS in the dedicated database batch.
6. Run final CI and release validation after integration work is complete.
