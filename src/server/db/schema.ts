import { date, int, mysqlEnum, mysqlTable, time, varchar } from "drizzle-orm/mysql-core";

/**
 * Read-only mapping of the existing database/lib_main.sql DDL (December 11, 2026).
 * Do not add columns or constraints here without an approved migration.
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
});

/** Legacy plaintext credentials. Mapped for parity ONLY; never query for login. */
export const legacyPasswords = mysqlTable("password", {
  id: varchar("id", { length: 30 }).notNull().primaryKey(),
  pass: varchar("pass", { length: 30 }).notNull(),
});
