# one2 database migration baseline

This repository currently contains a **partial migration slice** beginning at 0059. The migration filename checker now validates that the files present are sequential, while clearly warning when the repository does not contain the original baseline. It does not pretend that the earlier migrations have been recovered.

Use `npm run check:migrations -- --require-start 0001` when auditing a repository that is expected to contain its complete migration history. The normal CI check omits that strict option because this repository is an incremental application-code overlay on an existing database foundation.

The tenant security preflight checks RLS and policy declarations present in the available migration slice. If a helper such as `public.has_org_role` is referenced but its definition is absent from this partial slice, the checker reports it as an external prerequisite rather than certifying the function. Inspect the live function definition and grants before applying these migrations.

**Important:** CI passing these static checks does not prove that migrations can safely run on the Supabase project. Recover and compare the authoritative earlier SQL history, check the Supabase migration ledger, and dry-run the complete migration sequence against a disposable project first.
