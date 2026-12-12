# Library Management — Next.js migration

Work only in branch new-application. Main and all original Flask modules remain
unchanged. Existing MySQL schema retained.

## Phases
- Phase 01: Next.js App Router, TypeScript, Tailwind, GitHub CI.
- Phase 02: Drizzle schema mapping, lazy MySQL pool, safe introspection.
- Phase 03: Student UI preserved exactly (original markup/CSS/image assets);
  authenticated student/faculty check-in and check-out.
- Phase 04: Protected redesigned admin dashboard, analytics, Excel import/export.
- Phase 05: Developer panel migration: separately authenticated workspace,
  file manager, guarded real local-only shell.
- Phase 06: Deterministic attendance auto-exit and stale-log cleanup.
  Dry-run by default, external scheduler, MySQL advisory lock, transactions,
  no public trigger, configurable candidate 20:00 IST cutoff. No job enabled
  or database modified. See docs/PHASE_06_ATTENDANCE_CLEANUP.md.
- Phase 07: E2E database/browser tests and deployment/rollback planning.

## Safety and outstanding work
- The legacy code has conflicting 16:30 and 22:54 auto-exit schedules.
  The proposed 20:00 cutoff needs explicit operator approval before enabling.
- No migration or automatic edits to populated lib_main.
- Student UI CSS/HTML and image blobs are unchanged. Regression tests run in CI.
- Developer terminal is restricted to trusted local development.
- CI cannot test live MySQL, actual scheduler reliability or manual visual parity.
- Avoid simultaneous running of old Flask and Next.js auto-exit jobs.
