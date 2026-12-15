# Phase 04 — Protected Admin Dashboard

## Functionality
The Flask admin code and template were reviewed and migrated to Next.js:
- Live occupancy, today's entries, unique visitors and peak hour.
- Four analytics charts: peak hours, daily entries, weekly entries, monthly entries.
- PDF export of analytics charts from the browser.
- Paginated active visitors and individual attendance history.
- Excel .xlsx exports: daily logs, date-range logs, students, faculty.
- Excel .xlsx imports: student/faculty upserts.

The admin interface is a modern responsive redesign. The Student UI requirement
overrides the redesign for the Student page only, which remains unchanged.

## Authentication and security
- Separate ADMIN_LOGIN_ID, ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET.
- Admin cookie library_admin_http is signed, HttpOnly and SameSite Strict, with an
  8-hour expiration. Admin page checks authentication before rendering.
- Kiosk cookie library_kiosk_http NEVER grants access to admin endpoints.
- Auth and import POSTs require the exact HTTP Origin matching the listener Host.
- API responses are no-store with sanitized error messages.
- Login throttle is in-process, 5 failed attempts per 15 minutes. Shared rate
  limiting is still required before multi-instance production deployment.

## MySQL and Excel safety
- Existing MySQL schema is unchanged. No DDL or database migration executed.
- Separate database account should have only necessary SELECT on tables,
  INSERT/UPDATE on logs/students/faculty, no DDL, and no legacy password access.
- XLSX import: file <=2 MB, <=2000 rows, exact headers, no formulas,
  valid registration and faculty email domain, whole-file transaction.
- Faculty XLSX imports accept both 4- and 5-digit IDs without leading zeros.
  History supports All/Student/Faculty and matches faculty IDs exactly.
- XLSX export: 20,000 row maximum, 366-day maximum date range,
  cells escaped against formula injection.
- Date-based analytics use Asia/Kolkata local date.
- The background exit scheduler and startup cleanup are not migrated yet.

## Local setup and manual checks
1. Prepare a sanitized nonproduction MySQL/MariaDB database.
2. Install Node.js 22+ and dependencies using npm install.
3. Copy .env.example into .env.local.
4. Set ADMIN_LOGIN_ID and a separate ADMIN_SESSION_SECRET (32+ random chars).
5. Generate an admin password hash:
   read -rs ADMIN_PASSWORD_TO_HASH; export ADMIN_PASSWORD_TO_HASH;
   npm run admin:hash; unset ADMIN_PASSWORD_TO_HASH
6. Put the resulting salt:hash into ADMIN_PASSWORD_HASH.
7. Run npm run check and npm run db:verify, then npm run dev.
8. Visit /admin/login, verify login, logout, authorization and page redirects.
9. Verify charts/history, XLSX imports/exports, PDF export and rollback scenarios.

## Remaining verification
GitHub Actions verifies lint, type checks, offline unit tests and build.
A real database and browser are needed to validate data-related features,
layout and imports/exports end-to-end. No university live database was accessed.

## Rollback
Main branch, original Flask apps and original database records are untouched.
Do not merge, deploy or migrate data without independent approval.
The developer panel remains deferred.
