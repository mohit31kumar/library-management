import { indiaClock, formatPeakHour } from "@/features/attendance/time";

export type RangeKey = "7d" | "30d" | "90d";
export const rangeDays: Record<RangeKey, number> = { "7d": 7, "30d": 30, "90d": 90 };
export function validRange(value: string | null): RangeKey | null {
  if (value === null) return "30d";
  return value === "7d" || value === "30d" || value === "90d" ? value : null;
}
export function shiftISODate(date: string, offset: number): string {
  const parsed = new Date(date + "T00:00:00.000Z");
  if (Number.isNaN(parsed.valueOf())) throw new Error("Invalid ISO date");
  parsed.setUTCDate(parsed.getUTCDate() + offset);
  return parsed.toISOString().slice(0, 10);
}
export function getPeriod(range: RangeKey, now: Date = new Date()) {
  const today = indiaClock(now).date;
  const length = rangeDays[range];
  const start = shiftISODate(today, 1 - length);
  const previousEnd = shiftISODate(start, -1);
  return { today, start, end: today, previousStart: shiftISODate(previousEnd, 1 - length), previousEnd, days: length, range };
}
export type DailyRow = { day: string; entries: number; uniques: number; exits: number };
export type RoleDailyRow = { day: string; role: string | null; entries: number };
export type HourRow = { hour: number; entries: number };
export type HeatRow = { weekday: number; hour: number; entries: number };
export type Department = { name: string; visits: number };
export type RecentEvent = { id: number; kind: "entry" | "exit"; role: string | null; code: string; at: string };

export type DashboardAnalytics = {
  range: RangeKey; period: { start: string; end: string; days: number };
  updatedAt: string;
  metrics: {
    inside: number; entriesToday: number; exitsToday: number; visitors: number;
    entries: number; previousEntries: number; growthPercent: number | null;
    avgStayMinutes: number | null; incomplete: number; staleOpen: number;
    completed: number; open: number;
    checkoutSources?: { manual:number; closing:number; startup:number; administrative:number; unknown:number };
  };
  daily: DailyRow[];
  byRole: Array<{ day: string; Student: number; Faculty: number; Unspecified: number }>;
  roles: Array<{ role: string; entries: number }>;
  hourly: Array<{ hour: number; label: string; entries: number; exits: number }>;
  heatmap: HeatRow[];
  departments: Department[];
  topDays: DailyRow[];
  alerts: Array<{ key: string; title: string; count: number; detail: string }>;
  recent: RecentEvent[];
};

/** Whole-calendar-day normalization: missing dates display zero instead of drawing misleading gaps. */
export function fillDailySeries(start: string, length: number, source: readonly Omit<DailyRow, "exits">[], exits: readonly { day: string; exits: number }[] = []): DailyRow[] {
  const map = new Map(source.map((row) => [row.day, row]));
  const exitMap = new Map(exits.map(row => [row.day, Number(row.exits)]));
  return Array.from({ length }, (_, i) => {
    const day = shiftISODate(start, i);
    const row = map.get(day);
    return { day, entries: Number(row?.entries ?? 0), uniques: Number(row?.uniques ?? 0), exits: exitMap.get(day) ?? 0 };
  });
}
export function fillRoleSeries(
  daily: readonly DailyRow[], values: readonly RoleDailyRow[],
) {
  const combined = new Map<string, { Student: number; Faculty: number; Unspecified: number }>();
  for (const row of values) {
    const key = row.day;
    if (!combined.has(key)) combined.set(key, { Student: 0, Faculty: 0, Unspecified: 0 });
    const role = row.role === "Student" || row.role === "Faculty" ? row.role : "Unspecified";
    combined.get(key)![role] += Number(row.entries);
  }
  return daily.map(({ day }) => ({ day, ...(combined.get(day) ?? { Student: 0, Faculty: 0, Unspecified: 0 }) }));
}
export function mergeHours(entries: readonly HourRow[], exits: readonly HourRow[]) {
  const entryMap = new Map(entries.map((item) => [Number(item.hour), Number(item.entries)]));
  const exitMap = new Map(exits.map((item) => [Number(item.hour), Number(item.entries)]));
  return Array.from({ length: 24 }, (_, hour) => {
    return {
      hour,
      label: formatPeakHour(hour),
      entries: entryMap.get(hour) ?? 0,
      exits: exitMap.get(hour) ?? 0,
    };
  });
}
export function calculateGrowth(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || previous <= 0) return null;
  return Math.round((current - previous) * 1000 / previous) / 10;
}
export function normalizedRoleMix(roles: readonly { role: string | null; entries: number }[]) {
  const totals = { Student: 0, Faculty: 0, Unspecified: 0 };
  for (const item of roles) {
    const role = item.role === "Student" || item.role === "Faculty" ? item.role : "Unspecified";
    totals[role] += Number(item.entries);
  }
  return Object.entries(totals).filter(([, entries]) => entries > 0).map(([role, entries]) => ({ role, entries }));
}
export function formatEventTimestamp(date: string | null, time: string | null): string | null {
  if (!date || !time) return null;
  return date + " " + time.slice(0, 8) + " IST";
}
/** UI never receives names, email addresses, or full registration numbers in the live feed. */
export function maskedRegistration(reg: string): string {
  const last = reg.slice(-3);
  return "•••" + last;
}
