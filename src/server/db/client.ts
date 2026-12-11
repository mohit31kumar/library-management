import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool, type Pool } from "mysql2/promise";

import { getDatabaseUrl } from "./env";
import * as schema from "./schema";

type ConnectionCache = { pool?: Pool };
const connectionCache = globalThis as typeof globalThis & {
  __libraryConnectionCache?: ConnectionCache;
};

export function getPool(): Pool {
  const cache = connectionCache.__libraryConnectionCache ??= {};
  if (!cache.pool) {
    // Lazy initialization: the Next.js build and public landing page require no DB.
    cache.pool = createPool({
      uri: getDatabaseUrl(),
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      enableKeepAlive: true,
    });
  }
  return cache.pool;
}

/**
 * Server-only database accessor. Calling this does not change the schema.
 * No API endpoint uses it until the later, separately approved phases.
 */
export function getDatabase() {
  return drizzle(getPool(), { schema, mode: "default" });
}

export type LibraryDatabase = ReturnType<typeof getDatabase>;
