import type { Pool, RowDataPacket } from "mysql2/promise";
import { indiaClock } from "@/features/attendance/time";
import { applicableHours, shiftDay, validHours, type OperatingHours } from "@/features/attendance/operating-hours";
type Query = Pick<Pool, "query">;
type HoursRow = RowDataPacket & { effectiveDate: string; openingTime: string; closingTime: string };
export async function getHoursHistory(db: Query): Promise<OperatingHours[]> {
  const [rows] = await db.query<HoursRow[]>(
    "SELECT DATE_FORMAT(effective_date,'%Y-%m-%d') AS effectiveDate, TIME_FORMAT(opening_time,'%H:%i') AS openingTime, TIME_FORMAT(closing_time,'%H:%i') AS closingTime FROM library_operating_hours ORDER BY effective_date");
  if (!rows.length || rows.some(r => !validHours(r.openingTime, r.closingTime))) throw Error("Operating hours not configured.");
  return rows.map(r => ({ effectiveDate: r.effectiveDate, openingTime: r.openingTime, closingTime: r.closingTime }));
}
export async function getOperatingHours(db: Query, date: string): Promise<OperatingHours> {
  return applicableHours(await getHoursHistory(db), date);
}
export async function settingsSnapshot(db: Query, now = new Date()) {
  const today = indiaClock(now).date;
  const history = await getHoursHistory(db);
  return { today, current: applicableHours(history, today), scheduled: history.find(h => h.effectiveDate > today) ?? null };
}
export async function scheduleOperatingHours(db: Query, opening: string, closing: string, now = new Date()) {
  if (!validHours(opening, closing)) throw Error("Opening must be earlier than closing (HH:mm).");
  const date = shiftDay(indiaClock(now).date, 1);
  // Guard the date again in SQL so a request delayed across midnight cannot rewrite history.
  await db.query("INSERT INTO library_operating_hours (effective_date,opening_time,closing_time) SELECT ?,?,? FROM DUAL WHERE ? > DATE(DATE_ADD(UTC_TIMESTAMP(),INTERVAL 330 MINUTE)) ON DUPLICATE KEY UPDATE opening_time=VALUES(opening_time),closing_time=VALUES(closing_time)",
    [date, opening + ":00", closing + ":00", date]);
  const snapshot = await settingsSnapshot(db);
  if (snapshot.scheduled?.effectiveDate !== date || snapshot.scheduled.openingTime !== opening || snapshot.scheduled.closingTime !== closing) throw Error("Schedule changed concurrently or the day has changed; refresh and retry.");
  return snapshot;
}
/** Correlated subqueries retain the original effective hours on historic rows. */
export const openingForEntry = "(SELECT opening_time FROM library_operating_hours WHERE effective_date <= logs.entry_date ORDER BY effective_date DESC LIMIT 1)";
export const closingForEntry = "(SELECT closing_time FROM library_operating_hours WHERE effective_date <= logs.entry_date ORDER BY effective_date DESC LIMIT 1)";
