# Faculty registration compatibility

## Contract and schema audit

- Old faculty IDs are four decimal digits (1000–9999); new ones have five
  (10000–99999). Leading zeros are not assigned. Both lengths remain valid
  for attendance and directory imports.
- Faculty lookup uses the complete identifier, never a suffix or zero-padding.
  Student lookup continues to use the last five digits (including leading zeros).
- The checked-in legacy DDL (`lagacy/database/lib_main.sql`) and Drizzle mapping
  use a signed INT primary key for faculty, VARCHAR(20) for the log registration
  and a nullable role enum. Five digits fit without schema alterations. The
  legacy schema contract tests remain in place.
- No database migration, existing-ID rewrite, or live data change is required.
  Production schema/data have not been accessed during this source audit.

## Application behavior

- Mouse and keyboard enrollment share the same validator; typed or pasted
  invalid characters/extra digits are not removed or truncated. Students
  continue to use a five-digit suffix, including any leading zero.
- Attendance uses the pair (role, full registration). An old faculty member
  with 1234, a new faculty member with 11234, and a student whose complete
  registration is 11234 can have independent attendance. Existing matched
  directory-row locks and transaction rollback remain in place. Unknown or
  duplicate open logs for the exact identity require librarian review; no
  automatic role inference or data rewrite is performed.
- Admin history defaults to All, which includes student matches, exact valid
  faculty matches, and exact unassigned historical matches with their original
  role shown. Selecting Faculty searches exact full registration only;
  Student retains five-digit suffix search and full registration lookup.
- Faculty workbook headers and transactional upsert behavior are unchanged.
  Both valid lengths can appear together; duplicates, malformed IDs,
  leading-zero text, obvious zero-padding number formats and formulas are
  rejected. Imported values are converted to numbers only after validation.
- Directory exports and historical log IDs are retained unchanged; the
  existing admin analytics already count distinct role + full registration.
  Kiosk unique visitor counts now use both fields as well.

## Verification

Tests cover both identifier ranges and invalid inputs, independent attendance
with overlapping digits and roles, duplicate/unknown-role open log rejection,
exact history query scope, XLSX round-trip, duplicate import rejection and
legacy student assets. The database tests use synthetic connections to
exercise the real transaction functions and SQL parameter scope, not a live
production database. No production data or schema was modified.
