# Next.js Migration — Phases 01–02

## Approved decisions
- Complete frontend/backend migration into Next.js, modern UI, preserve workflows.
- Retain existing MySQL/MariaDB schema initially.
- Defer developer panel.
- Verify and approve each phase before implementing the next.
- Work ONLY on `new-application`. Keep `main` untouched.

## Phase 01 (verified)
- Next.js App Router + React + TypeScript + Tailwind and responsive foundation UI.
- A public `/api/health` endpoint that exposes no records.
- GitHub Actions lint/typecheck/build verified.

## Phase 02 (implementation)
- Original SQL dump mapped to Drizzle ORM, with exact table names, columns and keys.
- Lazy server-only MySQL pool, read-only repository primitives and URL validation.
- Database drift verifier using INFORMATION_SCHEMA (SELECT-only).
- Offline migration generation configuration; no migrations executed.
- Tests for schema mappings and drift; GitHub Actions lint/typecheck/tests/build.
- See `docs/PHASE_02_DATABASE.md` for details and limitations.

**Still pending:** safe live database connectivity verification (requires a
nonproduction MySQL/MariaDB connection). No university data is read in CI.

## Remaining phases
- 03: student/faculty attendance parity and secure sessions.
- 04: protected admin analytics, records and import/export.
- 05: developer panel deferred by decision.
- 06: scheduled jobs and stale attendance cleanup.
- 07: deployment, regression testing, reversible cutover.

## Rollback and safety
The legacy Flask code and SQL dump are intact. Never apply generated baseline
CREATE TABLE DDL to the existing populated database. Require explicit approval
for structural changes, production connection or deployment.
