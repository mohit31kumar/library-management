import "server-only";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { getPool } from "@/server/db/client";
import { indiaClock, formatPeakHour } from "@/features/attendance/time";
import type { ImportKind, ImportedRow } from "./validation";

type CountRow = RowDataPacket & { value: number };
type DataRow = RowDataPacket & Record<string, string | number | null>;
type SeriesRow = RowDataPacket & { label: string; entries: number };
type ActiveRow = RowDataPacket & {
  full_reg_no: string; name: string | null; branch: string | null;
  year: string | null; role: string | null; entry_time: string | null; email: string | null;
};
type HistoryRow = RowDataPacket & {
  id: number; full_reg_no: string; name: string | null; branch: string | null; year: string | null;
  role: string | null; entry_date: string | null; entry_time: string | null;
  exit_date: string | null; exit_time: string | null;
};
const LIMIT_EXPORT = 20_000;
const pool = () => getPool();

export async function getAdminDashboard() {
  const today = indiaClock().date;
  const [[active], [entries], [visitors], [peakToday], [peakWeek], [daily], [weekly], [monthly]] = await Promise.all([
    pool().query<CountRow[]>("SELECT COUNT(*) AS value FROM logs WHERE exit_date IS NULL"),
    pool().query<CountRow[]>("SELECT COUNT(*) AS value FROM logs WHERE entry_date = ?", [today]),
    pool().query<CountRow[]>("SELECT COUNT(DISTINCT full_reg_no) AS value FROM logs WHERE entry_date = ?", [today]),
    pool().query<(RowDataPacket & { hour: number | null })[]>(
      "SELECT HOUR(entry_time) AS hour FROM logs WHERE entry_date = ? GROUP BY HOUR(entry_time) ORDER BY COUNT(*) DESC, hour DESC LIMIT 1",
      [today]),
    pool().query<SeriesRow[]>(
      "SELECT CONCAT(LPAD(HOUR(entry_time), 2, '0'), ':00') AS label, COUNT(*) AS entries FROM logs WHERE entry_date >= DATE_SUB(?, INTERVAL 6 DAY) AND entry_date <= ? AND entry_time IS NOT NULL GROUP BY HOUR(entry_time) ORDER BY HOUR(entry_time)",
      [today, today]),
    pool().query<SeriesRow[]>(
      "SELECT DATE_FORMAT(entry_date, '%Y-%m-%d') AS label, COUNT(*) AS entries FROM logs WHERE entry_date IS NOT NULL AND entry_date <= ? GROUP BY entry_date ORDER BY entry_date DESC LIMIT 7", [today]),
    pool().query<SeriesRow[]>(
      "SELECT YEARWEEK(entry_date, 3) AS label, COUNT(*) AS entries FROM logs WHERE entry_date IS NOT NULL AND entry_date <= ? GROUP BY YEARWEEK(entry_date, 3) ORDER BY YEARWEEK(entry_date, 3) DESC LIMIT 4", [today]),
    pool().query<SeriesRow[]>(
      "SELECT DATE_FORMAT(entry_date, '%Y-%m') AS label, COUNT(*) AS entries FROM logs WHERE entry_date IS NOT NULL AND entry_date <= ? GROUP BY DATE_FORMAT(entry_date, '%Y-%m') ORDER BY label DESC LIMIT 12", [today]),
  ]);
  return {
    inside: Number(active[0]?.value ?? 0),
    todayEntries: Number(entries[0]?.value ?? 0),
    uniqueVisitors: Number(visitors[0]?.value ?? 0),
    peakToday: formatPeakHour(peakToday[0]?.hour),
    charts: {
      peak: peakWeek.map((r) => ({ label: String(r.label), entries: Number(r.entries) })),
      daily: daily.slice().reverse().map((r) => ({ label: String(r.label), entries: Number(r.entries) })),
      weekly: weekly.slice().reverse().map((r) => ({ label: String(r.label), entries: Number(r.entries) })),
      monthly: monthly.slice().reverse().map((r) => ({ label: String(r.label), entries: Number(r.entries) })),
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function getActiveUsers(page: number, size: number) {
  const offset = (page - 1) * size;
  const [[totals], [rows]] = await Promise.all([
    pool().query<CountRow[]>("SELECT COUNT(*) AS value FROM logs WHERE exit_date IS NULL"),
    pool().query<ActiveRow[]>(
      "SELECT full_reg_no, name, branch, year, role, TIME_FORMAT(entry_time, '%H:%i:%s') AS entry_time, email FROM logs WHERE exit_date IS NULL ORDER BY entry_date DESC, entry_time DESC, id DESC LIMIT ? OFFSET ?",
      [size, offset],
    ),
  ]);
  return { items: rows, total: Number(totals[0]?.value ?? 0), page, size };
}

export async function getUserHistory(code: string, page: number, size: number) {
  const offset = (page - 1) * size;
  const suffix = /^\d{4,5}$/.test(code);
  const where = suffix
    ? "((role = 'Student' AND RIGHT(full_reg_no, 5) = ?) OR (role = 'Faculty' AND RIGHT(full_reg_no, 4) = ?))"
    : "full_reg_no = ?";
  const args: Array<string | number> = suffix ? [code, code] : [code];
  const [[total], [rows]] = await Promise.all([
    pool().query<CountRow[]>("SELECT COUNT(*) AS value FROM logs WHERE " + where, args),
    pool().query<HistoryRow[]>(
      "SELECT id, full_reg_no, name, branch, year, role, DATE_FORMAT(entry_date, '%Y-%m-%d') AS entry_date, " +
      "TIME_FORMAT(entry_time, '%H:%i:%s') AS entry_time, DATE_FORMAT(exit_date, '%Y-%m-%d') AS exit_date, " +
      "TIME_FORMAT(exit_time, '%H:%i:%s') AS exit_time FROM logs WHERE " + where +
      " ORDER BY entry_date DESC, entry_time DESC, id DESC LIMIT ? OFFSET ?",
      [...args, size, offset],
    ),
  ]);
  return { items: rows, total: Number(total[0]?.value ?? 0), page, size };
}

export type ExportKind = "students" | "faculty" | "daily" | "range";
export async function getExportRows(kind: ExportKind, start?: string, end?: string) {
  const sqlLogs = "SELECT full_reg_no, name, branch, year, email, DATE_FORMAT(entry_date, '%Y-%m-%d') AS entry_date, " +
    "TIME_FORMAT(entry_time, '%H:%i:%s') AS entry_time, DATE_FORMAT(exit_date, '%Y-%m-%d') AS exit_date, " +
    "TIME_FORMAT(exit_time, '%H:%i:%s') AS exit_time, role FROM logs ";
  const args: string[] = [];
  let query: string;
  if (kind === "students") query = "SELECT full_reg_no, name, branch, year FROM students ORDER BY full_reg_no";
  else if (kind === "faculty") query = "SELECT full_reg_no, name, email FROM faculty ORDER BY full_reg_no";
  else if (kind === "daily") { query = sqlLogs + "WHERE entry_date = ? ORDER BY entry_time DESC"; args.push(start!); }
  else { query = sqlLogs + "WHERE entry_date BETWEEN ? AND ? ORDER BY entry_date DESC, entry_time DESC"; args.push(start!, end!); }
  const [rows] = await pool().query<DataRow[]>(query + " LIMIT ?", [...args, LIMIT_EXPORT + 1]);
  if (rows.length > LIMIT_EXPORT) throw new Error("Export exceeds 20,000 rows. Choose a smaller date range.");
  const columns = kind === "students" ? ["full_reg_no", "name", "branch", "year"] :
    kind === "faculty" ? ["full_reg_no", "name", "email"] :
      ["full_reg_no", "name", "branch", "year", "email", "entry_date", "entry_time", "exit_date", "exit_time", "role"];
  return { rows, columns };
}

export async function upsertPeople(kind: ImportKind, rows: readonly ImportedRow[]): Promise<number> {
  const connection = await pool().getConnection();
  try {
    await connection.beginTransaction();
    for (const row of rows) {
      if (kind === "students") {
        await connection.execute<ResultSetHeader>(
          "INSERT INTO students (full_reg_no, name, branch, year) VALUES (?, ?, ?, ?) " +
          "ON DUPLICATE KEY UPDATE name = VALUES(name), branch = VALUES(branch), year = VALUES(year)",
          [row.full_reg_no, row.name, row.branch ?? null, row.year ?? null],
        );
      } else {
        await connection.execute<ResultSetHeader>(
          "INSERT INTO faculty (full_reg_no, name, email) VALUES (?, ?, ?) " +
          "ON DUPLICATE KEY UPDATE name = VALUES(name), email = VALUES(email)",
          [Number(row.full_reg_no), row.name, row.email ?? null],
        );
      }
    }
    await connection.commit();
    return rows.length;
  } catch {
    await connection.rollback();
    throw new Error("Import transaction failed; no changes committed.");
  } finally {
    connection.release();
  }
}
