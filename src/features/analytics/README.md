# Admin analytics and data management — Phase 04

Admin routes are protected with a separate, signed administrator session.

- /admin and /admin/login: dashboard and login screen.
- /api/admin/auth/login and /api/admin/auth/logout: login/logout.
- /api/admin/dashboard: occupancy and four chart series.
- /api/admin/active: paginated active visitor list.
- /api/admin/history: paginated student/faculty attendance search.
- /api/admin/export: protected Excel exports (daily/range/directories).
- /api/admin/import/students and /api/admin/import/faculty: validated Excel upserts.

No administrator API is accessible using only a kiosk session.
The Student UI, legacy Flask files, database schema and main branch are unchanged.
