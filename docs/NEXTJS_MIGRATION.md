# Library Management — Next.js migration

Work only in branch new-application. Main and all original Flask modules remain
unchanged. Existing MySQL schema retained.

## Phases
- Phase 01: Next.js App Router, TypeScript, Tailwind, GitHub CI.
- Phase 02: Drizzle schema mapping, lazy MySQL pool, safe introspection.
- Phase 03: Student UI preserved exactly (original markup/CSS/image assets);
  authenticated student/faculty check-in and check-out.
- Phase 04: Protected redesigned admin dashboard, analytics, Excel import/export.
- Phase 05: Developer panel migration (new approval supersedes deferral):
  separate authenticated workspace, file manager, and real local-only shell.
  See docs/PHASE_05_DEVELOPER.md.
- Phase 06: Reliable auto-exit scheduler and cleanup (not started).
- Phase 07: End-to-end database/browser checks and deployment planning.

## Safety and outstanding work
- Never make schema changes to populated lib_main during migration.
- Student UI CSS and image blobs are preserved; regression tests must pass.
- Terminal is restricted to explicit localhost development configuration and
  never enabled in NODE_ENV=production.
- CI is offline: no production database, no shell execution, no real file
  mutations. Browser and sanitized-database verification still required.
