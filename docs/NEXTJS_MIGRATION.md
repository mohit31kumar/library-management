# Next.js Migration — Phase 01

## Approved decisions
- Migrate frontend and backend into one full-stack Next.js application.
- Redesign the UI while preserving working attendance and administration workflows.
- Keep the existing MySQL/MariaDB schema initially.
- Defer the developer panel.
- Verify every phase and wait for approval before the next.
- Only write migration changes to `new-application`; leave `main` intact.

## Phase 01 deliverables
- Next.js App Router, React, TypeScript, Tailwind CSS, ESLint.
- Responsive non-operational landing page and non-operational admin placeholder.
- A framework-only `/api/health` endpoint.
- Feature scaffolding, environment example, GitHub Actions build checks.
- Preserve all legacy Flask directories (`Students/`, `Admin/`, `dev_panel/`) and `database/`.

**Not yet migrated:** login, attendance, database access, analytics, imports/exports, scheduled exits, and developer tools.

## Local verification
1. Install Node.js 22 or newer.
2. Run `npm install`; commit the generated `package-lock.json` to the working branch before production deployment.
3. Run `npm run check` (lint, TypeScript, build).
4. Run `npm run dev` and open http://localhost:3000.
5. Check http://localhost:3000/api/health.

A database is **not** required during Phase 01.

## Known legacy risks and later phases
- Legacy admin endpoints have no proper authorization: avoid exposing them publicly.
- The developer panel has remote shell command execution: its migration is deferred.
- Legacy password checks and session configuration are insecure: replace rather than copy.
- The committed SQL dump includes personal data: use anonymized datasets for development.
- The Flask worker declares competing automatic-exit schedules: resolve before Phase 06.

Phase 02: database models and safe server architecture.
Phase 03: student/faculty attendance parity.
Phase 04: protected admin dashboard with exports and analytics.
Phase 05: deferred developer panel.
Phase 06: reliable scheduled attendance jobs.
Phase 07: integration verification, deployment, and reversible cutover.

## Rollback
The original Flask application and schema remain intact on `main`. Avoid destructive migrations and retain database backups before deployment.
