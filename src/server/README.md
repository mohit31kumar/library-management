# Server-only data layer — Phase 02

- `db/schema.ts`: TypeScript mappings of the four existing tables.
- `db/schema-contract.ts`: exact legacy column/key/collation metadata checks.
- `db/env.ts`: fail-closed MySQL connection URL validation.
- `db/client.ts`: lazy mysql2 pool and typed Drizzle accessor. Never import into client components.
- `repositories/attendance.ts`: read-only repository functions, not exposed to routes.

No database tables were altered, no existing data was copied, no migrations were run,
and no new API routes expose library records. The legacy `password` table is
mapped for schema parity only and MUST NOT be used for new authentication.

`npm run db:verify` compares actual INFORMATION_SCHEMA metadata on a separately
configured database. This command performs only SELECT queries.
