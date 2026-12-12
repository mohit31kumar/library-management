import { z } from "zod";

const databaseUrlSchema = z
  .string()
  .min(1)
  .url()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "mysql:" && parsed.hostname.length > 0 && parsed.pathname.length > 1;
    } catch {
      return false;
    }
  }, "DATABASE_URL must be a mysql:// URL with a host and database name");

/** Never log the value of DATABASE_URL or a validation exception containing it. */
export function getDatabaseUrl(): string {
  const value = process.env.DATABASE_URL;
  if (!value) {
    throw new Error("DATABASE_URL is missing. Configure a safe development/read-only MySQL connection.");
  }

  const validation = databaseUrlSchema.safeParse(value);
  if (!validation.success) {
    throw new Error("DATABASE_URL is invalid. Expected mysql://user:password@host:port/database.");
  }
  return validation.data;
}
