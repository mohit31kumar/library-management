# Library Management Next.js migration

## Approved scope and branch
Complete frontend/backend migration; preserve MySQL schema. New-application branch
only; main remains unchanged. Developer panel is deferred. Each phase requires
verification and approval to advance.

## Phase 01 — complete
Next.js App Router, TypeScript, Tailwind, basic landing, API health and CI.

## Phase 02 — complete (offline verification)
Drizzle table mappings, server-only MySQL pool, schema metadata checks, read-only
repository foundation. The legacy schema/data remain unchanged.

## Phase 03 — student/faculty portal (exact original interface)
- Next.js page reuses the original HTML/CSS structure and exact binary images.
- Preserved original login overlay, logo, panels, clock, typography and animations.
- Secure kiosk authentication via scrypt environment hash + HttpOnly cookie.
- Protected attendance status, atomic check-in/check-out, live stats and user list.
- Tests protect original CSS/images and selected original markup.
- See docs/PHASE_03_STUDENT_PORTAL.md for setup and verification limitations.

No real database or production environment was accessed by GitHub Actions.
No scheduled auto-exits, admin redesign, or developer panel work done in Phase 03.

## Later phases
Phase 04: protected admin dashboard, exports/imports and analytics.
Phase 05: developer panel deferred.
Phase 06: scheduled cleanup/auto-exit worker.
Phase 07: integration, deployment, cutover and rollback.

## Data safety
The committed legacy SQL dump contains personal data and plaintext legacy passwords.
Do not import it into CI. Avoid public deployment of Flask admin/dev endpoints.
Do not apply a generated CREATE TABLE baseline to a populated database.
