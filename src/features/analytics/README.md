# Light admin analytics redesign

Selected white-background design. Connected to protected MySQL-backed dashboard, visitor history, pagination, imports/exports and real-data charts. See docs/ADMIN_REDESIGN_LIGHT.md.

## Analytics exports

Use **Export report** in Overview or Analytics. Select PDF or XLSX. Reports
use the current 7/30/90-day range and the selected calendar date (or Today).
The server creates a fresh read-only report; the calendar is independent of
the analytics date range. Both formats use the same report data model.

- PDF: branded A4 pages with complete, unsampled daily data, all 24 hours,
  calendar, day summary, visitor breakdown, departments, outcomes and alerts.
- XLSX: nine structured sheets with typed dates/times, numeric data, filters,
  frozen headers and calendar intensity colours. Excel-native chart objects
  are not generated; chart-ready data is included.
- Raw attendance export is separate and includes each visit once if its
  entry date or complete exit date falls in the inclusive date range.
  Directory exports keep the original exact import headers; IDs remain text.
  Empty exports contain headers (no fabricated rows).
- All API routes require an admin session. Reports are uncached. The
  20,000-row and 366-inclusive-day limits remain for raw exports.
- Entry hours are 07:00–23:00 IST; the default opt-in cleanup cutoff is 23:00.
  Existing explicit cutoff settings and installed schedulers must be reviewed
  separately before enabling or changing cleanup.

Validation: `npm run check` runs the automated report model, PDF/XLSX
round-trip, route permission, error, date-boundary and attendance tests.
Route smoke tests use synthetic data and a mocked MySQL connection; validate
the actual database and local browser before production rollout.
