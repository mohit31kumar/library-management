import "server-only";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { isFacultyRegistration } from "@/features/attendance/validation";
import { getPool } from "@/server/db/client";
import type { ImportKind, ImportedRow } from "./validation";
import { historyPredicate, type HistoryRole } from "./history-query";

type CountRow = RowDataPacket & { value: number };
type DataRow = RowDataPacket & Record<string, string | number | null>;
type ActiveRow = RowDataPacket & {
  full_reg_no: string; name: string | null; branch: string | null;
  year: string | null; role: string | null; entry_time: string | null; email: string | null;
};
type HistoryRow = RowDataPacket & {
  id: number; full_reg_no: string; name: string | null; branch: string | null; year: string | null;
  role: string | null; entry_date: string | null; entry_time: string | null;
  exit_date: string | null; exit_time: string | null; exit_source:string;
};
const LIMIT_EXPORT = 20_000;
const pool = () => getPool();

export async function getActiveUsers(page: number, size: number) {
  const offset = (page - 1) * size;
  const [[totals], [rows]] = await Promise.all([
    pool().query<CountRow[]>("SELECT COUNT(*) AS value FROM logs WHERE exit_date IS NULL AND exit_time IS NULL"),
    pool().query<ActiveRow[]>(
      "SELECT full_reg_no, name, branch, year, role, TIME_FORMAT(entry_time, '%H:%i:%s') AS entry_time, email FROM logs WHERE exit_date IS NULL AND exit_time IS NULL ORDER BY entry_date DESC, entry_time DESC, id DESC LIMIT ? OFFSET ?",
      [size, offset],
    ),
  ]);
  return { items: rows, total: Number(totals[0]?.value ?? 0), page, size };
}

export async function getUserHistory(code: string, page: number, size: number, role: HistoryRole = "All") {
  const offset = (page - 1) * size;
  const { where, args } = historyPredicate(code, role);
  const [[total], [rows]] = await Promise.all([
    pool().query<CountRow[]>("SELECT COUNT(*) AS value FROM logs WHERE " + where, args),
    pool().query<HistoryRow[]>(
      "SELECT id, full_reg_no, name, branch, year, role, DATE_FORMAT(entry_date, '%Y-%m-%d') AS entry_date, " +
      "TIME_FORMAT(entry_time, '%H:%i:%s') AS entry_time, DATE_FORMAT(exit_date, '%Y-%m-%d') AS exit_date, " +
      "TIME_FORMAT(exit_time, '%H:%i:%s') AS exit_time, exit_source FROM logs WHERE " + where +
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
    "TIME_FORMAT(exit_time, '%H:%i:%s') AS exit_time, role, CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL THEN exit_source ELSE NULL END AS exit_source FROM logs ";
  const args: string[] = [];
  let query: string;
  if (kind === "students") query = "SELECT full_reg_no, name, branch, year FROM students ORDER BY full_reg_no";
  else if (kind === "faculty") query = "SELECT full_reg_no, name, email FROM faculty ORDER BY full_reg_no";
  else if (kind === "daily") { query = sqlLogs + "WHERE (entry_date = ? OR (exit_date = ? AND exit_time IS NOT NULL)) ORDER BY entry_date DESC, entry_time DESC, id DESC"; args.push(start!, start!); }
  else { query = sqlLogs + "WHERE (entry_date BETWEEN ? AND ? OR (exit_date BETWEEN ? AND ? AND exit_time IS NOT NULL)) ORDER BY entry_date DESC, entry_time DESC, id DESC"; args.push(start!, end!, start!, end!); }
  const [rows] = await pool().query<DataRow[]>(query + " LIMIT ?", [...args, LIMIT_EXPORT + 1]);
  if (rows.length > LIMIT_EXPORT) throw new Error("Export exceeds 20,000 rows. Choose a smaller date range.");
  const columns = kind === "students" ? ["full_reg_no", "name", "branch", "year"] :
    kind === "faculty" ? ["full_reg_no", "name", "email"] :
      ["full_reg_no", "name", "branch", "year", "email", "entry_date", "entry_time", "exit_date", "exit_time", "role", "exit_source"];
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
        if (!isFacultyRegistration(row.full_reg_no)) throw new Error("Invalid faculty registration number.");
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
