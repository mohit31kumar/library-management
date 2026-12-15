import { date, datetime, int, mysqlEnum, mysqlTable, time, varchar } from "drizzle-orm/mysql-core";

/**
 * Mapping of legacy DDL plus the approved additive operating-hours migration.
 * Apply scripts/migrate-operating-hours.ts before starting the upgraded app.
 *
 * The legacy database mixes latin1 and utf8mb4 table collations. Drizzle
 * models the columns/keys but does not model the original per-table charset
 * or the faculty email CHECK constraint. Do NOT apply generated baseline DDL
 * to the populated database.
 */
export const students = mysqlTable("students", {
  fullRegNo: varchar("full_reg_no", { length: 20 }).notNull().primaryKey(),
  name: varchar("name", { length: 100 }),
  branch: varchar("branch", { length: 50 }),
  year: varchar("year", { length: 20 }),
});

export const faculty = mysqlTable("faculty", {
  fullRegNo: int("full_reg_no").notNull().primaryKey(),
  name: varchar("name", { length: 250 }),
  email: varchar("email", { length: 255 }),
});

export const logs = mysqlTable("logs", {
  id: int("id").notNull().autoincrement().primaryKey(),
  fullRegNo: varchar("full_reg_no", { length: 20 }).notNull(),
  name: varchar("name", { length: 100 }),
  branch: varchar("branch", { length: 50 }),
  year: varchar("year", { length: 20 }),
  email: varchar("email", { length: 100 }),
  entryDate: date("entry_date", { mode: "string" }),
  entryTime: time("entry_time"),
  exitDate: date("exit_date", { mode: "string" }),
  exitTime: time("exit_time"),
  role: mysqlEnum("role", ["Student", "Faculty"]),
  exitSource: mysqlEnum("exit_source", ["unknown", "manual", "closing_cleanup", "startup_cleanup", "administrative_correction"]).notNull().default("unknown"),
});

/** Legacy plaintext credentials. Mapped for parity ONLY; never query for login. */
export const legacyPasswords = mysqlTable("password", {
  id: varchar("id", { length: 30 }).notNull().primaryKey(),
  pass: varchar("pass", { length: 30 }).notNull(),
});

export const libraryOperatingHours = mysqlTable("library_operating_hours", {
  effectiveDate: date("effective_date", { mode: "string" }).notNull().primaryKey(),
  openingTime: time("opening_time").notNull(),
  closingTime: time("closing_time").notNull(),
});
export const libraryCleanupRuns = mysqlTable("library_cleanup_runs", {
  id: int("id").notNull().autoincrement().primaryKey(),
  triggerType: mysqlEnum("trigger_type", ["startup","closing","manual"]).notNull(),
  targetDate: date("target_date", { mode:"string" }).notNull(),
  startedAt: datetime("started_at", { mode:"string", fsp:3 }).notNull(),
  finishedAt: datetime("finished_at", { mode:"string", fsp:3 }),
  status: mysqlEnum("status", ["running","completed","failed"]).notNull(),
  eligibleBefore: int("eligible_before").notNull().default(0),
  closed: int("closed").notNull().default(0),
  eligibleRemaining: int("eligible_remaining").notNull().default(0),
  reviewNeeded: int("review_needed").notNull().default(0),
});
