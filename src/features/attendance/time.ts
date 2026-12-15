import { BASELINE_HOURS } from "./operating-hours";
/** Operating hours and date boundaries are based on Asia/Kolkata, not server UTC. */
export type LocalClock = { date: string; time: string; hour: number; isoDay: string };
export function indiaClock(now: Date = new Date()): LocalClock {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const date = get("year") + "-" + get("month") + "-" + get("day");
  const time = get("hour") + ":" + get("minute") + ":" + get("second");
  return { date, time, hour: Number(get("hour")), isoDay: date };
}
export const LIBRARY_OPEN_HOUR = Number(BASELINE_HOURS.openingTime.slice(0,2));
export const LIBRARY_CLOSE_HOUR = Number(BASELINE_HOURS.closingTime.slice(0,2));
export const LIBRARY_OPEN_TIME = BASELINE_HOURS.openingTime;
export const LIBRARY_CLOSE_TIME = BASELINE_HOURS.closingTime;
export function isEntryAllowed(hour: number): boolean {
  return hour >= LIBRARY_OPEN_HOUR && hour < LIBRARY_CLOSE_HOUR;
}
/** 23:59:59.999 IST as UTC epoch milliseconds for this India calendar day. */
export function endOfIndiaDay(now: Date = new Date()): number {
  const date = indiaClock(now).date;
  return Date.parse(date + "T18:29:59.999Z");
}
export function formatPeakHour(hour: number | null | undefined): string {
  if (hour === null || hour === undefined || !Number.isFinite(hour)) return "N/A";
  if (hour === 0) return "12 AM";
  if (hour < 12) return String(hour) + " AM";
  if (hour === 12) return "12 PM";
  return String(hour - 12) + " PM";
}
