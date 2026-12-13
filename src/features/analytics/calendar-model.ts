import { indiaClock } from "@/features/attendance/time";
import { shiftISODate } from "./dashboard-model";

export type CalendarDay = { day: string; entries: number; uniques: number; exits: number };
export type AttendanceCalendar = { month: string; today: string; days: CalendarDay[] };
export const earliestMonth = "1000-01"; // MySQL DATE minimum supported year.

export function validCalendarMonth(month: string, today: string): boolean {
  return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) && month <= today.slice(0, 7);
}

export function calendarMonthBounds(month: string) {
  const start = month + "-01";
  const first = new Date(start + "T00:00:00Z");
  const next = new Date(first);
  next.setUTCMonth(next.getUTCMonth() + 1);
  next.setUTCDate(0);
  const end = next.toISOString().slice(0, 10);
  return { start, end, length: next.getUTCDate(), leading: (first.getUTCDay() + 6) % 7 };
}

export function calendarPeriod(month: string | null, now = new Date()) {
  const today = indiaClock(now).date;
  const value = month ?? today.slice(0, 7);
  if (!validCalendarMonth(value, today)) return null;
  const { start, end } = calendarMonthBounds(value);
  return { month: value, today, start, end: end < today ? end : today };
}

/** Past month navigation selects its last day; returning to the current month selects today. */
export function navigateCalendarMonth(month: string, offset: -1 | 1, today: string): string | null {
  const first = new Date(month + "-01T00:00:00Z");
  first.setUTCMonth(first.getUTCMonth() + offset);
  const next = first.toISOString().slice(0, 7);
  if (!validCalendarMonth(next, today)) return null;
  return next === today.slice(0, 7) ? today : calendarMonthBounds(next).end;
}

/** Only elapsed days are normalized to zero; future dates remain absent. */
export function fillCalendarDays(
  month: string, today: string,
  entries: readonly { day: string; entries: number; uniques: number }[],
  exits: readonly { day: string; exits: number }[],
): CalendarDay[] {
  const entryMap = new Map(entries.map(row => [row.day, row]));
  const exitMap = new Map(exits.map(row => [row.day, row.exits]));
  const { start, length } = calendarMonthBounds(month);
  return Array.from({ length }, (_, i) => shiftISODate(start, i)).filter(day => day <= today).map(day => ({
    day, entries: Number(entryMap.get(day)?.entries ?? 0),
    uniques: Number(entryMap.get(day)?.uniques ?? 0), exits: Number(exitMap.get(day) ?? 0),
  }));
}

/** Intensity relative to the busiest recorded day of the displayed month. */
export function attendanceIntensity(entries: number, max: number): number {
  return entries > 0 && max > 0 ? Math.min(4, Math.ceil(entries / max * 4)) : 0;
}
