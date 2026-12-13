# Light admin dashboard redesign — approved image 2

## Selected direction
White/light-blue responsive dashboard inspired by the second generated concept.
All analytics are computed from the existing MySQL tables logs, students, faculty.
No sample values or invented resources are shown.
Student portal's HTML, CSS and assets remain unchanged.

## Connected controls
- Separate protected /admin and /admin/login with independent authentication.
- 7/30/90-day date-range selector changes all date-based graphs and KPIs.
- Refresh button and 30-second auto refresh invoke the protected
  /api/admin/dashboard?range=7d|30d|90d endpoint.
- Header registration search opens the existing visitor history workflow.
- Live visitor pagination, history pagination, Excel imports/exports and
  independent admin logout are preserved.
- Analytics PDF and XLSX use the shared scoped report model, complete date series and an independent selected calendar date.

## Real metrics and charts
- Current open attendance sessions, today's check-ins and today's exits (IST).
- Unique visitors across selected range, scoped by role and registration.
- Average duration of valid, completed recorded visits.
- Check-in growth vs previous equal-length period, only with a baseline.
- Daily entries and same-day distinct visitors (area chart).
- Student and faculty daily check-ins (multi-series line).
- Role distribution (Student/Faculty/Unspecified, by check-ins).
- Hourly check-ins versus exits (grouped bar).
- Weekday/hour heatmap (relative traffic intensity).
- Most active STUDENT DEPARTMENTS from logs.branch.
- Entry-to-exit flow and incomplete timestamp pairs.
- Top five busiest dates, data-quality alerts, recent masked attendance.

## Claims explicitly excluded
Database has NO seat capacity, physical library locations, loans, separate
staff/guest roles, terminal uptime or exit reason. Do not invent them.
Auto-closed and manual exits cannot be distinguished by current schema.

When no records exist a panel shows a clear empty state, not fabricated data.

## Verification
CI validates TypeScript, lint, unchanged Student UI regression tests and
pure date/aggregation tests. Real MySQL, browser layout and Excel/PDF actions
must be verified against a sanitized test DB before merge or deployment.
Main branch, MySQL DDL, legacy Flask apps and Student UI are untouched.
