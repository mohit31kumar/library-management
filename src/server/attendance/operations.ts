import "server-only";
import type { PoolConnection, RowDataPacket, ResultSetHeader } from "mysql2/promise";
import { getPool } from "@/server/db/client";
import { indiaClock, formatPeakHour } from "@/features/attendance/time";
import { entryAllowedAt } from "@/features/attendance/operating-hours";
import { getOperatingHours } from "@/server/settings/operating-hours";
import { isFacultyRegistration, type VisitorIdentity, type VisitorRole } from "@/features/attendance/validation";

type UserRow = RowDataPacket & {
  full_reg_no: string | number;
  name: string | null;
  branch?: string | null;
  year?: string | null;
  email?: string | null;
};
type OpenLogRow = RowDataPacket & { id: number; role: VisitorRole | null };
type CountRow = RowDataPacket & { value: number };
type HourRow = RowDataPacket & { hour: number | null };
type InsideRow = RowDataPacket & { full_reg_no: string; name: string | null; role: VisitorRole | null };
type Lookup = { user: UserRow } | { error: string };

async function findUser(connection: PoolConnection, visitor: VisitorIdentity, lock: boolean): Promise<Lookup> {
  if (visitor.role === "Faculty" && !isFacultyRegistration(visitor.code)) {
    return { error: "Invalid faculty registration number." };
  }
  const sql = visitor.role === "Student"
    ? "SELECT full_reg_no, name, branch, year FROM students WHERE full_reg_no LIKE ? LIMIT 2"
    : "SELECT full_reg_no, name, email FROM faculty WHERE full_reg_no = ? LIMIT 2";
  const args = [visitor.role === "Student" ? "%" + visitor.code : Number(visitor.code)];
  const [rows] = await connection.query<UserRow[]>(sql + (lock ? " FOR UPDATE" : ""), args);
  if (!rows.length) return { error: "No " + visitor.role + " found with that code." };
  if (rows.length > 1) return { error: "Multiple matching registrations. Please contact the library administrator." };
  return { user: rows[0] };
}

// Unknown legacy roles cannot be safely assigned to a visitor. Include them
// so that the operation fails closed rather than creating or closing the wrong log.
async function findOpenLogs(connection: PoolConnection, fullRegNo: string, role: VisitorRole, lock: boolean) {
  const [rows] = await connection.query<OpenLogRow[]>(
    "SELECT id, role FROM logs WHERE full_reg_no = ? AND (role = ? OR role IS NULL OR role NOT IN ('Student','Faculty')) AND exit_date IS NULL ORDER BY id DESC LIMIT 2" + (lock ? " FOR UPDATE" : ""),
    [fullRegNo, role],
  );
  return rows;
}
function hasConflictingLogs(open: OpenLogRow[], role: VisitorRole): boolean {
  return open.length > 1 || open.some(log => log.role !== role);
}

/** Authorization is verified in the route, not here. */
export async function getVisitorStatus(visitor: VisitorIdentity) {
  const connection = await getPool().getConnection();
  try {
    const lookup = await findUser(connection, visitor, false);
    if ("error" in lookup) return { success: false, error: lookup.error };
    const fullRegNo = String(lookup.user.full_reg_no);
    const open = await findOpenLogs(connection, fullRegNo, visitor.role, false);
    if (hasConflictingLogs(open, visitor.role)) return { success: false, error: "Conflicting attendance records. Please contact the librarian." };
    return { success: true, user_name: lookup.user.name ?? "Visitor", user_inside: open.length === 1 };
  } finally {
    connection.release();
  }
}

export type CheckResult = { success: boolean; error?: string; message?: string; action?: "entry" | "exit" };
export async function checkVisitor(visitor: VisitorIdentity, getClock = indiaClock): Promise<CheckResult> {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    // Lock the user's row first. Concurrent submissions for the same user
    // serialize even when no open attendance log exists yet.
    const lookup = await findUser(connection, visitor, true);
    if ("error" in lookup) {
      await connection.rollback();
      return { success: false, error: lookup.error };
    }
    const user = lookup.user;
    const fullRegNo = String(user.full_reg_no);
    const open = await findOpenLogs(connection, fullRegNo, visitor.role, true);
    if (hasConflictingLogs(open, visitor.role)) {
      await connection.rollback();
      return { success: false, error: "Conflicting attendance records. Please contact the librarian." };
    }
    const clock = getClock();
    const name = user.name ?? "Visitor";
    if (open.length === 1) {
      const [updated] = await connection.execute<ResultSetHeader>(
        "UPDATE logs SET exit_date = ?, exit_time = ?, exit_source = 'manual' WHERE id = ? AND full_reg_no = ? AND role = ? AND exit_date IS NULL",
        [clock.date, clock.time, open[0].id, fullRegNo, visitor.role],
      );
      if (updated.affectedRows !== 1) throw new Error("Attendance update conflict");
      await connection.commit();
      return { success: true, action: "exit", message: "Goodbye! " + name + " exited the library." };
    }
    const hours = await getOperatingHours(connection, clock.date);
    if (!entryAllowedAt(clock.time, hours)) {
      await connection.rollback();
      return { success: false, error: "Library closed. Hours: " + hours.openingTime + "–" + hours.closingTime + " IST" };
    }
    await connection.execute<ResultSetHeader>(
      "INSERT INTO logs (full_reg_no, name, branch, year, email, entry_date, entry_time, role) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [fullRegNo, user.name, user.branch ?? null, user.year ?? null, user.email ?? null, clock.date, clock.time, visitor.role],
    );
    await connection.commit();
    return { success: true, action: "entry", message: "Welcome! " + name + " entered the library." };
  } catch {
    await connection.rollback();
    throw new Error("Failed to save attendance transaction");
  } finally {
    connection.release();
  }
}

export async function getLiveStats() {
  const db = getPool();
  const today = indiaClock().date;
  const [total] = await db.query<CountRow[]>(
    "SELECT COUNT(*) AS value FROM logs WHERE entry_date = ?", [today],
  );
  const [unique] = await db.query<CountRow[]>(
    "SELECT COUNT(DISTINCT COALESCE(role, 'Unknown'), full_reg_no) AS value FROM logs WHERE entry_date = ?", [today],
  );
  const [inside] = await db.query<CountRow[]>(
    "SELECT COUNT(*) AS value FROM logs WHERE exit_date IS NULL",
  );
  const [peak] = await db.query<HourRow[]>(
    "SELECT HOUR(entry_time) AS hour FROM logs WHERE entry_date = ? GROUP BY HOUR(entry_time) ORDER BY COUNT(*) DESC, hour DESC LIMIT 1",
    [today],
  );
  return {
    total_entries_today: total[0]?.value ?? 0,
    unique_visitors_today: unique[0]?.value ?? 0,
    currently_inside: inside[0]?.value ?? 0,
    peak_hour_today: formatPeakHour(peak[0]?.hour),
  };
}

export async function getInsideVisitors() {
  const [rows] = await getPool().query<InsideRow[]>(
    "SELECT full_reg_no, name, role FROM logs WHERE exit_date IS NULL ORDER BY entry_date DESC, entry_time DESC LIMIT 500",
  );
  return rows.map((row) => ({
    code: row.role === "Faculty" ? String(row.full_reg_no) : String(row.full_reg_no).slice(-5),
    name: row.name ?? "",
  }));
}
