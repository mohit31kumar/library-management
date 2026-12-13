import { indiaClock, LIBRARY_CLOSE_TIME } from "@/features/attendance/time";

/** Phase 06 is intentionally opt-in; the legacy 16:30 / 22:54 schedules conflict. */
export const DEFAULT_AUTO_EXIT_CUTOFF = LIBRARY_CLOSE_TIME;
export const AUTO_EXIT_TIMEZONE = "Asia/Kolkata";
export const CLEANUP_BATCH_SIZE = 250;
export const CLEANUP_MAX_BATCHES = 20;

export type CleanupMode = "dry-run" | "apply";
export type CleanupClock = {
  today: string;
  nowTime: string;
  cutoffTime: string;
  dueToday: boolean;
};

export function parseCleanupCutoff(value: string = DEFAULT_AUTO_EXIT_CUTOFF): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new Error("ATTENDANCE_AUTO_EXIT_CUTOFF must be HH:mm in Asia/Kolkata.");
  }
  return value + ":00";
}

export function makeCleanupClock(now: Date = new Date(), cutoff: string = DEFAULT_AUTO_EXIT_CUTOFF): CleanupClock {
  if (!Number.isFinite(now.getTime())) throw new Error("Invalid cleanup clock.");
  const clock = indiaClock(now);
  const cutoffTime = parseCleanupCutoff(cutoff);
  return { today: clock.date, nowTime: clock.time, cutoffTime, dueToday: clock.time >= cutoffTime };
}

/** Mirrors the SQL candidate filter; useful for verifying boundary rules without a database. */
export function eligibleForAutomaticExit(
  record: {
    entryDate: string | null;
    entryTime: string | null;
    exitDate: string | null;
    exitTime: string | null;
  },
  clock: CleanupClock,
): boolean {
  if (record.exitDate !== null || record.exitTime !== null) return false;
  if (!record.entryDate || !record.entryTime) return false;
  if (record.entryDate > clock.today || record.entryTime > clock.cutoffTime) return false;
  return record.entryDate < clock.today || (record.entryDate === clock.today && clock.dueToday);
}
