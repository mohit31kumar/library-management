import "server-only";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { openingForEntry, closingForEntry } from "@/server/settings/operating-hours";
import { getPool } from "@/server/db/client";
import {
  type DashboardAnalytics, type RangeKey, type DailyRow, type RoleDailyRow,
  type HourRow, type HeatRow, fillDailySeries, fillRoleSeries, mergeHours,
  calculateGrowth, getPeriod, normalizedRoleMix, maskedRegistration, formatEventTimestamp,
} from "@/features/analytics/dashboard-model";

type StatsRow = RowDataPacket & {
  inside: number | null; entriesToday: number | null; exitsToday: number | null; staleOpen: number | null;
  mismatchedExit: number | null;
};
type TotalsRow = RowDataPacket & {
  entries: number; visitors: number; completed: number | null; open: number | null;
  avgStayMinutes: number | null; negativeDuration: number | null;
  manualExits?:number; closingExits?:number; startupExits?:number; administrativeExits?:number;
  longStay: number | null; offHours: number | null; unknownRole: number | null;
};
type CountRow = RowDataPacket & { entries: number };
type DBDateRow = RowDataPacket & { day: string; entries: number; uniques: number };
type DBExitDay = RowDataPacket & { day: string; exits: number };
type DBRoleDailyRow = RowDataPacket & RoleDailyRow;
type DBRoleRow = RowDataPacket & { role: string | null; entries: number };
type DBHourRow = RowDataPacket & HourRow;
type DBHeatRow = RowDataPacket & HeatRow;
type DBDepartment = RowDataPacket & { name: string; visits: number };
type DBEvent = RowDataPacket & {
  id: number; role: string | null; full_reg_no: string; date: string | null; time: string | null;
};

/**
 * All queries use existing students/faculty/logs schema only.
 * Never claim capacity, physical branches, loans, staff/guest roles or
 * auto-exit counts: these are NOT stored in lib_main.
 * Every date-window chart uses the selected period, both endpoints inclusive.
 */
export async function getAdminAnalytics(range: RangeKey, now = new Date(), db: Pick<Pool, "query"> = getPool()): Promise<DashboardAnalytics> {
  const period = getPeriod(range, now);
  const args = [period.start, period.end];
  const [
    [statusRows], [totalRows], [previousRows], [dailyRows], [dailyExitRows], [dailyRoleRows],
    [roleRows], [entryHours], [exitHours], [heatRows], [departmentRows],
    [entryEvents], [exitEvents],
  ] = await Promise.all([
    db.query<StatsRow[]>(
      "SELECT " +
      "COALESCE(SUM(CASE WHEN exit_date IS NULL AND exit_time IS NULL THEN 1 ELSE 0 END),0) AS inside, " +
      "COALESCE(SUM(CASE WHEN entry_date = ? THEN 1 ELSE 0 END),0) AS entriesToday, " +
      "COALESCE(SUM(CASE WHEN exit_date = ? AND exit_time IS NOT NULL THEN 1 ELSE 0 END),0) AS exitsToday, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NULL AND exit_time IS NULL AND entry_date < ? THEN 1 ELSE 0 END),0) AS staleOpen, " +
      "COALESCE(SUM(CASE WHEN (exit_date IS NULL AND exit_time IS NOT NULL) OR " +
      "(exit_date IS NOT NULL AND exit_time IS NULL) THEN 1 ELSE 0 END),0) AS mismatchedExit FROM logs",
      [period.today, period.today, period.today],
    ),
    db.query<TotalsRow[]>(
      "SELECT COUNT(*) AS entries, " +
      "COUNT(DISTINCT CONCAT(COALESCE(role,'Unknown'),':',full_reg_no)) AS visitors, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL THEN 1 ELSE 0 END),0) AS completed, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NULL AND exit_time IS NULL THEN 1 ELSE 0 END),0) AS open, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL AND exit_source = 'manual' THEN 1 ELSE 0 END),0) AS manualExits, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL AND exit_source = 'closing_cleanup' THEN 1 ELSE 0 END),0) AS closingExits, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL AND exit_source = 'startup_cleanup' THEN 1 ELSE 0 END),0) AS startupExits, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL AND exit_source = 'administrative_correction' THEN 1 ELSE 0 END),0) AS administrativeExits, " +

      "AVG(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL " +
      "AND TIMESTAMP(exit_date,exit_time) >= TIMESTAMP(entry_date,entry_time) " +
      "AND TIMESTAMPDIFF(MINUTE,TIMESTAMP(entry_date,entry_time),TIMESTAMP(exit_date,exit_time)) <= 1440 " +
      "THEN TIMESTAMPDIFF(MINUTE,TIMESTAMP(entry_date,entry_time),TIMESTAMP(exit_date,exit_time)) END) AS avgStayMinutes, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL " +
      "AND TIMESTAMP(exit_date,exit_time) < TIMESTAMP(entry_date,entry_time) THEN 1 ELSE 0 END),0) AS negativeDuration, " +
      "COALESCE(SUM(CASE WHEN exit_date IS NOT NULL AND exit_time IS NOT NULL " +
      "AND TIMESTAMPDIFF(HOUR,TIMESTAMP(entry_date,entry_time),TIMESTAMP(exit_date,exit_time)) > 12 THEN 1 ELSE 0 END),0) AS longStay, " +
      "COALESCE(SUM(CASE WHEN entry_time < " + openingForEntry + " OR entry_time >= " + closingForEntry + " THEN 1 ELSE 0 END),0) AS offHours, " +
      "COALESCE(SUM(CASE WHEN role IS NULL THEN 1 ELSE 0 END),0) AS unknownRole " +
      "FROM logs WHERE entry_date BETWEEN ? AND ?", args,
    ),
    db.query<CountRow[]>("SELECT COUNT(*) AS entries FROM logs WHERE entry_date BETWEEN ? AND ?", [period.previousStart, period.previousEnd]),
    db.query<DBDateRow[]>(
      "SELECT DATE_FORMAT(entry_date, '%Y-%m-%d') AS day, COUNT(*) AS entries, " +
      "COUNT(DISTINCT CONCAT(COALESCE(role,'Unknown'),':',full_reg_no)) AS uniques " +
      "FROM logs WHERE entry_date BETWEEN ? AND ? GROUP BY entry_date ORDER BY entry_date", args,
    ),
    db.query<DBExitDay[]>(
      "SELECT DATE_FORMAT(exit_date, '%Y-%m-%d') AS day, COUNT(*) AS exits FROM logs " +
      "WHERE exit_date BETWEEN ? AND ? AND exit_time IS NOT NULL GROUP BY exit_date ORDER BY exit_date", args,
    ),
    db.query<DBRoleDailyRow[]>(
      "SELECT DATE_FORMAT(entry_date, '%Y-%m-%d') AS day, role, COUNT(*) AS entries " +
      "FROM logs WHERE entry_date BETWEEN ? AND ? GROUP BY entry_date, role ORDER BY entry_date", args,
    ),
    db.query<DBRoleRow[]>(
      "SELECT role, COUNT(*) AS entries FROM logs WHERE entry_date BETWEEN ? AND ? GROUP BY role", args,
    ),
    db.query<DBHourRow[]>(
      "SELECT HOUR(entry_time) AS hour, COUNT(*) AS entries FROM logs " +
      "WHERE entry_date BETWEEN ? AND ? AND entry_time IS NOT NULL " +
      "GROUP BY HOUR(entry_time) ORDER BY hour", args,
    ),
    db.query<DBHourRow[]>(
      "SELECT HOUR(exit_time) AS hour, COUNT(*) AS entries FROM logs " +
      "WHERE exit_date BETWEEN ? AND ? AND exit_time IS NOT NULL " +
      "GROUP BY HOUR(exit_time) ORDER BY hour", args,
    ),
    db.query<DBHeatRow[]>(
      "SELECT WEEKDAY(entry_date) AS weekday, HOUR(entry_time) AS hour, COUNT(*) AS entries " +
      "FROM logs WHERE entry_date BETWEEN ? AND ? AND entry_time IS NOT NULL " +
      "GROUP BY WEEKDAY(entry_date), HOUR(entry_time) ORDER BY weekday, hour", args,
    ),
    db.query<DBDepartment[]>(
      "SELECT COALESCE(NULLIF(TRIM(branch),''),'Unspecified') AS name, COUNT(*) AS visits " +
      "FROM logs WHERE entry_date BETWEEN ? AND ? AND role = 'Student' " +
      "GROUP BY COALESCE(NULLIF(TRIM(branch),''),'Unspecified') ORDER BY visits DESC LIMIT 6", args,
    ),
    db.query<DBEvent[]>(
      "SELECT id, role, full_reg_no, DATE_FORMAT(entry_date, '%Y-%m-%d') AS date, " +
      "TIME_FORMAT(entry_time,'%H:%i:%s') AS time FROM logs " +
      "WHERE entry_date BETWEEN ? AND ? AND entry_time IS NOT NULL " +
      "ORDER BY entry_date DESC, entry_time DESC, id DESC LIMIT 6", args,
    ),
    db.query<DBEvent[]>(
      "SELECT id, role, full_reg_no, DATE_FORMAT(exit_date, '%Y-%m-%d') AS date, " +
      "TIME_FORMAT(exit_time,'%H:%i:%s') AS time FROM logs " +
      "WHERE exit_date BETWEEN ? AND ? AND exit_time IS NOT NULL " +
      "ORDER BY exit_date DESC, exit_time DESC, id DESC LIMIT 6", args,
    ),
  ]);
  const status = statusRows[0];
  const totals = totalRows[0];
  const daily: DailyRow[] = fillDailySeries(
    period.start, period.days,
    dailyRows.map((r) => ({ day: String(r.day), entries: Number(r.entries), uniques: Number(r.uniques) })),
    dailyExitRows.map(r => ({ day: String(r.day), exits: Number(r.exits) })),
  );
  const byRole = fillRoleSeries(
    daily, dailyRoleRows.map((r) => ({ day: String(r.day), role: r.role, entries: Number(r.entries) })),
  );
  const roles = normalizedRoleMix(roleRows.map((r) => ({ role: r.role, entries: Number(r.entries) })));
  const events = [
    ...entryEvents.map((e) => ({ ...e, kind: "entry" as const })),
    ...exitEvents.map((e) => ({ ...e, kind: "exit" as const })),
  ].map((e) => ({
    id: e.id, kind: e.kind, role: e.role,
    code: maskedRegistration(String(e.full_reg_no)),
    at: formatEventTimestamp(e.date, e.time) || "",
  })).filter((e) => e.at !== "").sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7);

  const incomplete = Number(status?.mismatchedExit ?? 0) + Number(status?.staleOpen ?? 0) + Number(totals?.negativeDuration ?? 0);
  return {
    range,
    period: { start: period.start, end: period.end, days: period.days },
    updatedAt: new Date().toISOString(),
    metrics: {
      inside: Number(status?.inside ?? 0),
      entriesToday: Number(status?.entriesToday ?? 0),
      exitsToday: Number(status?.exitsToday ?? 0),
      visitors: Number(totals?.visitors ?? 0),
      entries: Number(totals?.entries ?? 0),
      previousEntries: Number(previousRows[0]?.entries ?? 0),
      growthPercent: calculateGrowth(Number(totals?.entries ?? 0), Number(previousRows[0]?.entries ?? 0)),
      avgStayMinutes: totals?.avgStayMinutes == null ? null : Math.round(Number(totals.avgStayMinutes)),
      completed: Number(totals?.completed ?? 0),
      checkoutSources: { manual:Number(totals?.manualExits??0), closing:Number(totals?.closingExits??0), startup:Number(totals?.startupExits??0), administrative:Number(totals?.administrativeExits??0), unknown:Math.max(0,Number(totals?.completed??0)-Number(totals?.manualExits??0)-Number(totals?.closingExits??0)-Number(totals?.startupExits??0)-Number(totals?.administrativeExits??0)) },
      open: Number(totals?.open ?? 0),
      incomplete,
      staleOpen: Number(status?.staleOpen ?? 0),
    },
    daily, byRole, roles,
    hourly: mergeHours(entryHours, exitHours),
    heatmap: heatRows.map((r) => ({ weekday: Number(r.weekday), hour: Number(r.hour), entries: Number(r.entries) })),
    departments: departmentRows.map((r) => ({ name: String(r.name), visits: Number(r.visits) })),
    topDays: daily.filter((d) => d.entries > 0).slice().sort((a, b) => b.entries - a.entries).slice(0, 5),
    alerts: [
      { key: "stale", title: "Open visits from previous days", count: Number(status?.staleOpen ?? 0), detail: "Check unresolved prior-day entries." },
      { key: "mismatch", title: "Incomplete exit timestamp pairs", count: Number(status?.mismatchedExit ?? 0), detail: "One exit field is missing (all dates)." },
      { key: "negative", title: "Exit recorded before entry", count: Number(totals?.negativeDuration ?? 0), detail: "Selected entry-date range." },
      { key: "late", title: "Entries outside standard hours", count: Number(totals?.offHours ?? 0), detail: "Outside the applicable operating hours for each entry date; review legacy records." },
      { key: "long", title: "Sessions longer than 12 hours", count: Number(totals?.longStay ?? 0), detail: "Selected entry-date range; may include auto-exits." },
      { key: "role", title: "Records with missing visitor role", count: Number(totals?.unknownRole ?? 0), detail: "Selected entry-date range." },
    ],
    recent: events,
  };
}
