import "server-only";
import { getPool } from "@/server/db/client";
import { getAdminAnalytics } from "./analytics-data";
import { getAttendanceCalendar } from "./calendar-data";
import { calendarPeriod } from "@/features/analytics/calendar-model";
import { buildAnalyticsReport, type ReportSelection } from "@/features/analytics/reports/report-model";

/** Read both windows from the same read-only MySQL transaction and IST clock.
 * Nothing is written, and the connection is returned before file generation.
 */
export async function getAnalyticsReport(selection: ReportSelection, now = new Date()) {
  const period = calendarPeriod(selection.calendarDate.slice(0,7), now);
  if (!period) throw new Error("Invalid calendar period.");
  const connection = await getPool().getConnection();
  try {
    await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    await connection.query("START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
    const analytics = await getAdminAnalytics(selection.range, now, connection);
    const calendar = await getAttendanceCalendar(period, connection);
    const report = buildAnalyticsReport(selection, analytics, calendar, now, new Date());
    await connection.commit();
    return report;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
