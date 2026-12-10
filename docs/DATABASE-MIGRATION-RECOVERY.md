# one2 Supabase foundation recovery

## Why this exists

The repository currently has application migrations numbered 0059 and 0060. They depend on an existing foundation: `organizations`, `organization_members`, `branches`, `public.has_org_role(...)`, and the `create_organization` RPC. The earlier 0001–0058 migration files are not present in this repository, so they must not be reconstructed by guessing or applied out of order.

## Read-only project audit

1. Open the intended one2 project in Supabase Dashboard.
2. Open SQL Editor.
3. Run `supabase/audits/one2-foundation-audit.sql`.
4. Save/export the result grid for review. The script only reads PostgreSQL catalogs and information_schema; it does not modify project data or schema.

The audit checks required tables, columns, helper functions and RLS-enabled state for the storefront tables. A PRESENT result proves only that the named object exists; it does not prove the function body, grants, policies, or data isolation are correct.

## Migration recovery gate

Before applying 0059 or 0060 to any environment:

- Obtain the authoritative 0001–0058 SQL files from the original Kanmani Batch 32 source repository/archive or the target project's migration history.
- Compare each file against the live schema and recorded migration versions.
- Confirm the exact `has_org_role` signature and implementation, including its membership check and pinned search_path.
- Confirm `create_organization` argument names and behavior match the settings page.
- Confirm `organization_members` columns and role values match the API.
- Review RLS policies and grants in the live database, not only migration text.
- Run the complete ordered migration set against a disposable Supabase project first.
- Back up the target project and use the normal Supabase migration workflow only after the dry run succeeds.

Do not create placeholder migrations 0001–0058 just to make CI green. Do not mark migrations as applied unless the corresponding schema changes have actually been verified.

## Current code gate

The CI migration preflight is expected to fail until the ordered foundation is restored. Unit tests passing does not mean the database schema, RLS, or production build is verified; downstream CI steps are skipped after the migration gate fails.
