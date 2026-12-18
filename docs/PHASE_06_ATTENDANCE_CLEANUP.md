# Managed operating hours and attendance cleanup

## Upgrade an existing database

1. Back up the sanitized/test database and verify the existing schema.
2. Stop all app instances and disable old Flask and external cleanup schedules.
3. Configure DATABASE_URL and, if required, a separate DDL-capable MIGRATION_DATABASE_URL targeting the same database (never commit credentials).
4. Run `npm run db:migrate` once. This idempotent additive migration creates
   dated operating hours and job history tables and adds the checkout-source
   column. Existing attendance timestamps and registration numbers are unchanged.
5. Run `npm run db:verify`. Restart only after schema verification succeeds.

The baseline uses 07:00–23:00 IST for pre-migration days because exact historic
hours were not recorded. The operator must review any exceptional historical
cutoff before running recovery. Historical exit sources remain unknown, rather
than guessed. No DDL is performed automatically on startup.

The normal app account needs SELECT/INSERT/UPDATE on the existing permitted
attendance/directory tables plus SELECT/INSERT/UPDATE on library_operating_hours
and library_cleanup_runs. No DDL is needed at runtime. Remove migration credentials
from the runtime environment. Use table metadata permissions for verification.

## Current workflow

- Admin > Settings displays current hours, the next scheduled hours and job history.
- Same-day schedules require opening before closing (HH:mm). Changes take effect
  the next IST day; the current and historic schedules cannot be altered there.
- Supported startup commands (npm run dev, npm start, npm run start:lan,
  start.sh/start.bat) supervise a separate cleanup loop. Direct Next CLI commands
  bypass the supervisor and are not supported for operating the library.
- Startup drains eligible prior-day entries and today's overdue entries before
  launching Next. Valid same-day visits before closing remain open. If migration,
  database connectivity or repeated recovery attempts fail, the app does not start.
- The worker checks persisted completion for the latest due closing date and
  wakes at closing or at most every 15 seconds. It catches up when the host wakes
  after a missed closing. On transient failure it retries.
- MySQL advisory locking, transactions and conditional updates prevent
  duplicate checkout. Each transaction handles up to 5,000 eligible records;
  the worker drains further batches. Invalid/incomplete or after-cutoff records
  remain for review. Cleanup does not delete attendance.
- Historical checkout is recorded on the original entry date at that date's
  configured closing time. Unknown-source historical records remain unknown.
- Observed manual checkout uses source manual. Automatic recovery uses
  startup_cleanup or closing_cleanup (manual batch cleanup also records the
  assumed closing time as closing_cleanup). No administrative correction UI
  is included. Immediate manual checkout uses administrative_correction.
- Job history records aggregate counts and status. An interrupted running
  audit is marked failed when the next worker acquires the lock.
- History, raw attendance XLSX, analytics and PDF/XLSX outcomes include
  checkout-source information. Recorded durations can include inferred exits.

## Maintenance and security

No external scheduler is required. Remove old timers, cron jobs and Flask
schedulers explicitly on the deployment machine; repository changes do not
disable installed jobs. The CLI dry-run remains available via
`npm run attendance:cleanup`; explicit manual application requires
ATTENDANCE_CLEANUP_MANUAL_ENABLED=true and `npm run attendance:cleanup:apply`.
The optional machine endpoint is disabled unless
ATTENDANCE_CLEANUP_CRON_ENABLED=true; requires an independent random bearer
secret. Neither flag controls the new managed startup/closing worker.

## Verification

`npm run check` passed: 63 automated tests, TypeScript, production build,
and zero lint errors (13 existing warnings). Tests exercise next-day settings
authorization and date guard, historic schedule selection, startup preservation,
lock contention, atomic audit and rollback, bounded backlog, and report exports.

A production-server smoke test used a synthetic mysql2 pool (no real records or
database credentials): startup closed one eligible fake record before the health
endpoint became available; kiosk page and admin login worked; unauthorized
settings access and invalid schedule changes were rejected; authenticated
settings returned the fake configuration; the external cron endpoint remained
disabled by default.

Actual MySQL/MariaDB migration, correlated UPDATE syntax/locking on the target
database, scheduler delivery on the long-running host, physical LAN clients,
Windows execution and browser-interaction acceptance still require deployment
testing. No real migration, cleanup or operating-hours change was executed.

## Immediate manual checkout

Preview with `npm run attendance:cleanup -- --now`. With
`ATTENDANCE_CLEANUP_MANUAL_ENABLED=true`, run `npm run attendance:cleanup:now`
to check out today's open visits at the current IST time, even before closing.
This includes people still present. Future entries, after-cutoff entries,
partial exits and previous days are excluded. Each invocation handles up to
5,000 visits and records administrative corrections under a manual run.
The command leaves operating hours and scheduled cleanup unchanged.
