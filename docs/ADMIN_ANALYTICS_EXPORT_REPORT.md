# Admin analytics export implementation and verification

Implemented on the `new-application` branch in six separate phases.

| Phase | Changes | Verification |
| --- | --- | --- |
| 1 | Align current 07:00–23:00 IST entry policy, calendar-date exit totals, all 24 hours, cross-day raw export, and inclusive range limit | 49 tests, lint and production build |
| 2 | Shared scoped report data and read-only repeatable-read snapshot with independent calendar date | 52 tests including transaction failure/release |
| 3 | Branded paginated A4 PDF with full daily and hourly series, calendar and operational insights | 54 tests; generated sample rendered and inspected |
| 4 | Nine-sheet XLSX, typed dates and times, filters, frozen headers, intensity colours and raw workbook improvements | 56 tests; independent XLSX reader checked actual values |
| 5 | Admin export dialog with PDF/XLSX, range and calendar scope, download validation and status | 58 tests, production build |
| 6 | Route, binary file, authentication, invalid input, empty report, limit and failure smoke tests; documentation | 59 tests, production build |

## Production-server smoke verification

The production build was started locally with a synthetic in-memory MySQL
pool and test-only admin credentials (no production records, secrets or
database configuration used). Actual HTTP results:

- Unauthenticated analytics download: 401; admin page redirects to login.
- Authenticated admin route: 200 and server-rendered export controls.
- Unsupported format: 400.
- Dashboard: 90 daily data points and all 24 hourly buckets.
- Calendar: 200.
- Authenticated PDF: 200, correct MIME and attachment filename, uncached,
  valid five-page A4 PDF for the fixture.
- Authenticated XLSX: 200, correct MIME and attachment filename, uncached,
  nine sheets and 90 complete date rows, 24 hourly rows, correct selected day.
- Raw XLSX: 200, exact registration identity and recorded cross-day visit.

Automated route tests additionally verify empty raw export, 20,000-row cap,
366-inclusive-day boundary, invalid calendar date, safe server error response,
rollback and release. Directory import round-trip continues to preserve both
faculty ID lengths.

## Limitations and deployment notes

- Live MySQL/MariaDB was not connected. The read-only snapshot and query
  behavior were exercised through a synthetic pool; verify against the
  deployment database before rollout.
- Client UI server rendering was tested; full hydrated browser interaction
  testing was not available because Chromium was not installed in the
  execution environment. Verify clicking the dialog and saving files on
  the actual kiosk/admin browser.
- PDF uses jsPDF's built-in Latin font; a full multilingual font pack is
  not bundled. XLSX preserves Unicode strings and offers chart-ready data
  rather than embedded Excel chart objects.
- The cleanup default and example timer now align with the latest entry
  policy (23:00 and 23:05 respectively). Existing configured cutoffs and
  installed timers are not changed, and cleanup remains opt-in. Review
  the appropriate actual cutoff before enabling; no live cleanup ran.
- No database schema, registration format, role permission or directory
  import headers changed. No deployment was performed.
- Lint: zero errors, 13 existing warnings unrelated to the exports.
