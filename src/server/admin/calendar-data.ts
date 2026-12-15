import "server-only";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { getPool } from "@/server/db/client";
import { calendarPeriod, fillCalendarDays, type AttendanceCalendar } from "@/features/analytics/calendar-model";

type Period = NonNullable<ReturnType<typeof calendarPeriod>>;
type EntryRow = RowDataPacket & { day: string; entries: number; uniques: number };
type ExitRow = RowDataPacket & { day: string; exits: number };

export async function getAttendanceCalendar(period: Period, db: Pick<Pool, "query"> = getPool()): Promise<AttendanceCalendar> {
  const args = [period.start, period.end];
  const [[entries], [exits]] = await Promise.all([
    db.query<EntryRow[]>(
      "SELECT DATE_FORMAT(entry_date,'%Y-%m-%d') AS day, COUNT(*) AS entries, " +
      "COUNT(DISTINCT CONCAT(COALESCE(role,'Unknown'),':',full_reg_no)) AS uniques " +
      "FROM logs WHERE entry_date BETWEEN ? AND ? GROUP BY entry_date ORDER BY entry_date", args,
    ),
    db.query<ExitRow[]>(
      "SELECT DATE_FORMAT(exit_date,'%Y-%m-%d') AS day, COUNT(*) AS exits " +
      "FROM logs WHERE exit_date BETWEEN ? AND ? AND exit_time IS NOT NULL GROUP BY exit_date ORDER BY exit_date", args,
    ),
  ]);
  return { month: period.month, today: period.today, days: fillCalendarDays(period.month, period.today, entries, exits) };
}
