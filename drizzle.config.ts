import { defineConfig } from "drizzle-kit";

// Offline migration generation only. No dbCredentials, push, or migrate command.
// This baseline mirrors existing tables: generated initial CREATE TABLE statements
// MUST NOT be applied to an already populated lib_main database.
export default defineConfig({
  dialect: "mysql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
});
