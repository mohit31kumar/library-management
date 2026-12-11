import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  CLEANUP_BATCH_SIZE, CLEANUP_MAX_BATCHES, makeCleanupClock,
  type CleanupClock, type CleanupMode,
} from "./cleanup-policy";

type CountRow = RowDataPacket & { total: number };
type LockRow = RowDataPacket & { acquired: number | null };
const LOCK_NAME = "library-management:attendance:auto-exit:v1";

export type CleanupReport = {
  mode: CleanupMode;
  dateIST: string;
  timeIST: string;
  cutoffIST: string;
  dueToday: boolean;
  eligibleBefore: number;
  closed: number;
  eligibleRemaining: number;
  reviewNeeded: number;
  moreBatchesNeeded: boolean;
};

/**
 * Idempotent condition: only open rows with both exit fields NULL are eligible.
 * We never infer an exit for rows missing entry data, or after-cutoff entries.
 */
const eligibleWhere = [
  "exit_date IS NULL",
  "exit_time IS NULL",
  "entry_date IS NOT NULL",
  "entry_time IS NOT NULL",
  "entry_time <= ?",
  "(entry_date < ? OR (entry_date = ? AND ? >= ?))",
].join(" AND ");

export function eligibilityParams(clock: CleanupClock): [string, string, string, string, string] {
  return [clock.cutoffTime, clock.today, clock.today, clock.nowTime, clock.cutoffTime];
}

/** Returns aggregate counts only, never names, registration numbers or log rows. */
async function countEligible(connection: PoolConnection, clock: CleanupClock): Promise<number> {
  const [rows] = await connection.query<CountRow[]>(
    "SELECT COUNT(*) AS total FROM logs WHERE " + eligibleWhere,
    eligibilityParams(clock),
  );
  return Number(rows[0]?.total ?? 0);
}

async function countForReview(connection: PoolConnection, clock: CleanupClock): Promise<number> {
  const [rows] = await connection.query<CountRow[]>(
    "SELECT COUNT(*) AS total FROM logs WHERE " +
      "(exit_date IS NULL AND exit_time IS NOT NULL) OR " +
      "(exit_date IS NOT NULL AND exit_time IS NULL) OR " +
      "(exit_date IS NULL AND (entry_date IS NULL OR entry_time IS NULL OR entry_date > ? OR entry_time > ?))",
    [clock.today, clock.cutoffTime],
  );
  return Number(rows[0]?.total ?? 0);
}

/**
 * One external invocation per schedule tick; do NOT register timers inside
 * Next.js or tie cleanup to loading the public Student page.
 *
 * GET_LOCK coordinates multiple workers sharing the same MySQL server.
 * UPDATE is conditional and transactional, so retries do not re-close rows.
 * Historical exit timestamp is the entry day at cutoff, never today's date.
 */
export async function runAttendanceCleanup(
  pool: Pick<Pool, "getConnection">,
  options: { mode: CleanupMode; now?: Date; cutoff?: string; enabled?: boolean },
): Promise<CleanupReport> {
  const clock = makeCleanupClock(options.now, options.cutoff);
  if (options.mode === "apply" && !options.enabled) {
    throw new Error("Attendance auto-exit must be explicitly enabled before applying changes.");
  }
  const connection = await pool.getConnection();
  let locked = false;
  let transaction = false;

  try {
    if (options.mode === "apply") {
      const [lockRows] = await connection.query<LockRow[]>(
        "SELECT GET_LOCK(?, 0) AS acquired", [LOCK_NAME],
      );
      if (lockRows[0]?.acquired !== 1) {
        throw new Error("Another attendance cleanup is already running, or DB locking is unavailable.");
      }
      locked = true;
      await connection.beginTransaction();
      transaction = true;
    }
    const eligibleBefore = await countEligible(connection, clock);
    const reviewNeeded = await countForReview(connection, clock);
    let closed = 0;
    let eligibleRemaining = eligibleBefore;

    if (options.mode === "apply") {
      for (let i = 0; i < CLEANUP_MAX_BATCHES; i++) {
        const [updated] = await connection.query<ResultSetHeader>(
          "UPDATE logs SET exit_date = entry_date, exit_time = ? WHERE " +
            eligibleWhere + " ORDER BY id LIMIT " + CLEANUP_BATCH_SIZE,
          [clock.cutoffTime, ...eligibilityParams(clock)],
        );
        closed += updated.affectedRows;
        if (updated.affectedRows < CLEANUP_BATCH_SIZE) break;
      }
      eligibleRemaining = await countEligible(connection, clock);
      await connection.commit();
      transaction = false;
    }

    return {
      mode: options.mode,
      dateIST: clock.today,
      timeIST: clock.nowTime,
      cutoffIST: clock.cutoffTime,
      dueToday: clock.dueToday,
      eligibleBefore,
      closed,
      eligibleRemaining,
      reviewNeeded,
      moreBatchesNeeded: options.mode === "apply" && eligibleRemaining > 0,
    };
  } catch (error) {
    if (transaction) await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    if (locked) {
      await connection.query("SELECT RELEASE_LOCK(?)", [LOCK_NAME]).catch(() => undefined);
    }
    connection.release();
  }
}
