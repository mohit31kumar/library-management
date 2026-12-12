# Phase 03 — Exact Student UI Migration

## User requirement
**The existing Students page interface must remain exactly the same.**
This overrides the earlier general UI-redesign decision for this page only.

## UI parity implementation
- Kept the project-owned Students/index.html structure/class names/id selectors.
- Copied Students/style.css **byte-for-byte** to public/student-legacy/style.css.
- Reused the exact original background.png and logo.png Git blobs, without transcoding.
- Kept the Jost font CDN URL, content copy, placement, colors, keyboard controls,
  login overlay, visitor table and animations.
- Replaced only Flask Jinja dynamic rows and redundant duplicate invisible toast,
  and replaced the old browser-only session with a secure Next.js backend.
- src/app/page.tsx renders trusted, compile-time markup (NOT user data). A client
  controller attaches event listeners and inserts visitor names via textContent.
- The same existing styles remain the source of truth. No redesign was attempted.

## Flow
1. GET / — identical student page with login overlay.
2. GET /api/auth/session — server verifies signed cookie.
3. POST /api/auth/login — kiosk ID and scrypt-hashed password from environment.
4. GET /api/attendance/stats, /api/attendance/inside — refresh every 15 seconds
   when session valid.
5. POST /api/attendance/status — 5-digit student suffix/full 4- or 5-digit faculty code lookup (no leading zeros).
6. POST /api/attendance/check — atomic check-in/check-out transaction.
7. POST /api/auth/logout — expires the signed session.

No login route accepts existing plaintext credentials stored in database.password.
On success the server sets an HttpOnly, SameSite=Strict session cookie expiring at
23:59:59 India time, replacing legacy localStorage's insecure trust mechanism.

## Concurrency and safety
- A row lock on the matched student/faculty record serializes attendance changes
  for that user, even when an open attendance log does not yet exist.
- Reject ambiguous matching student suffixes rather than choosing a random user.
- Roll back on conflicts/errors; do not log raw errors with credentials.
- Preserve exit outside library hours; only entry is restricted to 07:00–20:00 IST.
- On read-only routes, do not expose records without a valid signed session.
- Rate limit kiosk login in process (5 attempts per 15 minutes); use shared storage
  before any multi-instance deployment. Reverse proxy must forward trusted Origin
  or configure APP_ORIGIN.
- Open-log detection uses role plus full registration and exit_date IS NULL.
  Unassigned/unknown-role open logs with the same exact ID are blocked for review. Legacy code was inconsistent between
  exit_date and exit_time checks.
- A 500-row cap protects the live-inside listing; an admin audit can reconcile
  unusual larger occupancies in Phase 04.
- The automatic-exit cron and legacy startup cleanup are not migrated in Phase 03;
  Phase 06 will resolve the conflicting schedules. No automatic exit runs yet.

## Required local setup
1. Node.js 22+, MySQL/MariaDB installed; use a separate sanitized DB for testing.
2. Use a scoped DB account; minimum SELECT on students, faculty, logs,
   INSERT/UPDATE on logs, but NO direct access to password and no DDL.
3. Copy .env.example to .env.local. Set DATABASE_URL and SESSION_SECRET
   (at least 32 random characters).
4. Generate a non-plaintext password hash. From a Linux shell:
   \`read -rs KIOSK_PASSWORD_TO_HASH; export KIOSK_PASSWORD_TO_HASH;
   npm run kiosk:hash; unset KIOSK_PASSWORD_TO_HASH\`.
   Copy the generated \`salt:hash\` into KIOSK_PASSWORD_HASH; set KIOSK_LOGIN_ID.
   No password is committed or placed in the process command arguments.
5. Run \`npm install\`, \`npm run check\`, \`npm run db:verify\`, and \`npm run dev\`.
6. Open http://localhost:3000. Compare it side-by-side with the legacy student UI.
7. Test keyboard/mouse, refresh/login, entry/exit, role mismatch, 7AM/8PM boundary,
   duplicate submissions, invalid code, ambiguous suffix, and no-DB errors.

## Outstanding verification gates
- CI tests verify original CSS and image bytes and essential HTML markers.
- Live database functionality cannot be verified until a safe database is available.
- No automatic visual screenshot comparison has yet been performed.
- Credentials must be supplied in local environment variables before login works.
- Legacy Flask app, dev panel, SQL data and main branch remain untouched.
