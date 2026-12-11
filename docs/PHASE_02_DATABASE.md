# Phase 02 — Database & Server Foundation

## Source of truth
The December 11, 2026 `database/lib_main.sql` commit on `main` includes existing
students, faculty, logs, and password tables. Its sample data contains real person
information and must not be reused in tests or distributed.

Actual schema:
| Table | Primary key | Notes |
| --- | --- | --- |
| students | full_reg_no varchar(20) | utf8mb4_general_ci; name, branch, year nullable |
| faculty | full_reg_no int | latin1_swedish_ci; email CHECK constraint in legacy DDL |
| logs | id int AUTO_INCREMENT | latin1_swedish_ci; full_reg_no varchar(20); date/time pairs and nullable Student/Faculty role enum |
| password | id varchar(30) | latin1_swedish_ci; legacy plaintext pass varchar(30), insecure |

There are **no foreign keys** in the dump. The original code compares student
registration suffixes and faculty codes differently; do not change matching
behavior accidentally. Some legacy files use different "open log" criteria.
Those rules will be reconciled in Phase 03.

## What Phase 02 implemented
1. Typed Drizzle table mappings, preserving names and nullability.
2. Lazy mysql2 pool and server-only, read-only repository primitives.
3. Runtime validated DATABASE_URL and no database initialization at build time.
4. Exact schema metadata manifest and read-only verification CLI.
5. Offline migration generation setup; unit tests for field names and drift.
6. GitHub Actions lint, TypeScript, offline schema tests and production build.

## How to verify against a LOCAL or SANITIZED DB
Use Node.js 22+, then:
```sh
npm install
npm run check
# Copy .env.example to .env.local and set a READ-ONLY user + safe database URL.
npm run db:verify
```
`db:verify` only queries INFORMATION_SCHEMA and SELECT DATABASE(); it reads
no student, faculty, attendance or password rows and makes no writes. **This
step requires an actual reachable database and is NOT run in CI.**

## Migration safety policy
- `npm run db:generate` is an OFFLINE generator only. It may produce an initial
  CREATE TABLE migration that is **not safe to apply** to populated `lib_main`.
- Do not run `drizzle-kit push` or `drizzle-kit migrate` against legacy databases.
- No `db:push` or `db:migrate` commands are provided.
- Baseline the database after read-only introspection and explicit approval,
  including the legacy CHECK and collation details Drizzle cannot fully model.
- Make backups; work against a sanitized cloned database; approve any DDL separately.
- No DB credentials or real records should be added to GitHub Actions.

## Security limitations
- The `password` table stores insecure credentials. It is intentionally NOT used.
- No admin or attendance APIs connect to the database in this phase.
- Read-only repository functions are private and are NOT yet authorization-safe.
- A possible issue with ambiguous student registration suffixes is deferred to
  Phase 03 transaction and authorization planning.

## Verification gates
GitHub Actions validates code and offline schema mappings.
Actual live database connectivity, schema equality and real MySQL/MariaDB
compatibility remain unverified until a safe database is configured and
`npm run db:verify` succeeds.
