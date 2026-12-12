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
