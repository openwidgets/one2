# Repository cleanup — one2app

## Scope and safety

Cleanup is being performed on the dedicated branch `chore/repository-cleanup`, based on `main` commit `f61ba81fb2022ecac08f900651706a920b1ea2e2`. The live `main` branch is not modified by this cleanup branch.

The reviewed GitHub tree contains 122 tracked files and 62 directories. It is a compact Next.js/Supabase web application foundation; the uploaded Flutter and WhatsApp archives are not yet integrated into this tree.

## Changes in this cleanup pass

- Align the root README with the agreed product direction: Flutter-first, WhatsApp-native one2app, with web ERP as the management companion.
- Clarify which features are actually in the GitHub tree versus present only in uploaded source archives.
- Update the source inventory to the current GitHub baseline and distinguish archive inputs from integrated code.
- Remove the redundant empty `lib/tools/registry/data/.gitkeep`; the directory already contains the committed capability catalogue.
- Preserve application code, tests, migrations and the 10,000-record catalogue.

## What is intentionally not deleted

No application modules, API routes, migrations, tests, or registry data are removed in this pass. Their use and compatibility must be checked before retirement. The capability catalogue is large but actively referenced by the registry loader and validation scripts, so it remains in place.

## Follow-up cleanup

1. Deduplicate the uploaded Flutter/WhatsApp source batches and identify canonical versions.
2. Integrate the Flutter project with shared one2app APIs.
3. Integrate WhatsApp webhooks/flows behind the same tenant and authorization boundary.
4. Reconcile documentation and batch status as source modules land.
5. Review package/dependency usage and generated artifacts before removing anything.
6. Run tests, typecheck, lint, build and migration/security checks during the consolidated validation phase.

## Verification

This pass is a source/documentation organization change. It does not claim that the app builds, tests pass, database migrations are applied, or live integrations work. Those checks remain explicit release gates.
