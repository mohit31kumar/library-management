# Phase 06 — Safe Automatic Exit and Attendance Cleanup

## Why the Flask logic was replaced

Original Students/students.py includes:
- a BackgroundScheduler cron entry at **22:54 IST**;
- another BackgroundScheduler cron entry at **16:30 IST**;
- code comments and log messages claiming 16:30;
- startup cleanup invoked on **every public Student page load**;
- a public GET /startup-cleanup route that can trigger a database UPDATE;
- a broad SQL UPDATE that closes ALL open logs at the current date/time,
  including valid same-day visitors, and overwrites the historical exit time
  of old unclosed records.

These behaviors conflict with the existing 07:00–20:00 library hours and
are unreliable across multiple app workers or sleeping/free-tier instances.

## Policy, scheduling and approval

**Historical candidate policy:** 20:00 IST attendance cutoff. The current default is 23:00 IST to match the updated entry hours; explicitly configured cutoffs must be reviewed before enabling cleanup. Suggested invocation
**23:05 IST daily** by a dedicated scheduler external to Next.js.
The candidate is derived from the Student portal's 7 AM–8 PM entry hours.
The two legacy cutoffs are ambiguous. Confirm this cutoff with the library
operator before setting ATTENDANCE_CLEANUP_ENABLED=true.

**Disabled by default.** No cron, background process, startup hook, or
database cleanup is triggered by installing/deploying this code.
The Student UI and its entry/exit handlers remain untouched.

Use a reliable always-on scheduler. A sleeping free-tier web instance
cannot guarantee an exact execution time. Options include a dedicated
always-on VM systemd timer, an internal job runner, or an external platform
scheduler that invokes the authenticated endpoint. Only one job should be
configured per database and environment.

## What the job does

- Uses the explicit Asia/Kolkata clock even if Node.js/DB hosts run in UTC.
- Eligible log: exit_date IS NULL AND exit_time IS NULL, valid entry_date
  and entry_time, and entry_time <= the configured HH:mm cutoff.
- Previous-day eligible logs may be repaired on any later job invocation;
  today’s eligible logs are only closed at or after the cutoff.
- Auto exit_date is the ORIGINAL entry_date and exit_time is the cutoff.
  This avoids converting yesterday’s open log into a multi-day visit.
  This timestamp is an administrative assumption, not an observed checkout.
  The unchanged schema has no exit_reason flag, so this distinction cannot
  be stored per row without a separately approved DB change.
- Inconsistent logs (missing entry time/date, exit fields disagree, future
  entry dates, or entry time after cutoff) remain unchanged and are counted.
- The MySQL advisory lock GET_LOCK prevents overlapping jobs on a shared
  MySQL server. Each invocation processes up to 20 x 250 = 5,000 rows
  in one transaction with conditional UPDATEs and rollback on error.
- Repeating an already successful job leaves closed rows unchanged.
- Outputs **counts only**, not visitor names or registration numbers.
  Results include eligibleBefore, closed, remaining, reviewNeeded.
- More than 5,000 eligible rows? moreBatchesNeeded reports true, and a
  subsequent job can safely continue. Investigate unexpected backlog.

## CLI (preferred for self-hosted environments)

1. Prepare a sanitized test MySQL/MariaDB DB with a scoped account that
   can SELECT and UPDATE logs but has no DDL or access to legacy passwords.
2. npm install
3. Copy .env.example to .env.local and set a SAFE DATABASE_URL.
4. Use the default dry run first:
   npm run attendance:cleanup
5. Review counts and reconcile inconsistent attendance records.
6. Once the actual cutoff is confirmed, set
   ATTENDANCE_AUTO_EXIT_CUTOFF=23:00 (or the approved HH:mm),
   ATTENDANCE_CLEANUP_ENABLED=true.
7. Run one controlled test on a SANITIZED database:
   npm run attendance:cleanup:apply
8. Independently test a second invocation (closed=0) and a run before
   cutoff (today's visitors remain open).

To arrange a local daily job on an always-on Linux machine, use your
system's cron/systemd facility configured with Asia/Kolkata timezone and
a time **after** the approved cutoff. Example cron entries, provided for
manual review (NOT installed by this phase):

   CRON_TZ=Asia/Kolkata
   5 20 * * * cd /srv/library-management && /usr/bin/npm run attendance:cleanup:apply

The execution account must have access to .env.local and a live database.
Do not schedule both CLI and HTTP triggers for the same DB unnecessarily.
Use durable scheduler logs/monitoring to alert on nonzero exits.

## HTTP job endpoint (for a separate scheduler)

POST /api/internal/attendance-cleanup
Authorization: Bearer <ATTENDANCE_CLEANUP_CRON_SECRET>
Content-Type: application/json

    {"mode":"dry-run"}
    {"mode":"apply"}

Only accessible when ATTENDANCE_CLEANUP_ENABLED=true; secret must have
at least 32 characters and must not equal the app/admin/developer secrets.
Unconfigured/disabled endpoint returns 404; wrong secret returns 401.
No cookie, user or admin login can authorize it. GET has no mutating route.
Response is no-store and contains aggregate counts. No credentials or
database exceptions are returned. If using a cloud scheduler, use HTTPS
and its secret manager. Avoid storing a bearer token in public CI.

## Tests and verification gates

CI runs pure cutoff/time tests, fake DB dry-run and apply tests,
idempotence, advisory-lock exclusion, transaction rollback and the batch
cap. CI also continues running original Student UI byte-comparison tests,
admin tests, lint, TypeScript and production build.

Not done in CI:
- real database transactions or GET_LOCK on MySQL/MariaDB;
- proof of actual scheduler delivery, missed-run retry or monitoring;
- field policy approval of 23:00 cutoff;
- production DB updates or migration;
- live portal/cron concurrency and browser checks.

Before activation test with a SANITIZED DB, check transactions against
the actual schema, create rollback backups, and obtain explicit approval
for the cutoff and scheduler configuration. Do NOT run the legacy Flask
auto-exit scheduler at the same time as the Next.js scheduler.

## Reversibility

Set ATTENDANCE_CLEANUP_ENABLED=false and disable the external scheduler.
Existing Next.js public Student page and admin UI are unchanged.
The main branch, Flask code and SQL schema are unchanged.
Auto-exits that are already committed require a reviewed database rollback;
disabling the job does not undo previously written exit timestamps.
