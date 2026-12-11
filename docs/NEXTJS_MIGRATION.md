# Library Management Next.js migration

## Approved scope
Full Next.js frontend/backend migration while preserving the existing MySQL
schema. Work only on new-application and never change main. The Student UI
must retain its exact original appearance. Developer panel is deferred.

## Phase 01
Next.js App Router, React, TypeScript, Tailwind, lint/build CI.

## Phase 02
MySQL/Drizzle schema mappings, server-only pool and drift checks. Offline
verification passed; live database testing still required.

## Phase 03
Original Student HTML/CSS/images kept. Secure kiosk session and transactional
check-in/check-out. Offline parity checks passed, visual check still pending.

## Phase 04
- Modern, responsive protected admin console and separate admin login.
- Live stats, peak/daily/weekly/monthly charts and PDF report.
- Active visitor/history pagination.
- Student/faculty XLSX imports and exports, daily/range log exports.
- Bounded transactional imports and server-side authorization.
- See docs/PHASE_04_ADMIN.md for configuration and verification limitations.

## Later phases
Developer panel deferred. Phase 06 scheduler/cleanup; Phase 07
integration tests, deployment, cutover and rollback.

## Safety
The original SQL dump includes personal data; never load it into CI.
No schema migrations on populated lib_main or changes to main.
