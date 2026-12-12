import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "mysql2/promise";
import {
  CLEANUP_BATCH_SIZE,
  DEFAULT_AUTO_EXIT_CUTOFF,
  eligibleForAutomaticExit,
  makeCleanupClock,
  parseCleanupCutoff,
} from "../src/server/attendance/cleanup-policy";
import { runAttendanceCleanup } from "../src/server/attendance/cleanup-engine";

test("cutoff defaults to 20:00 IST and uses Indian local date, not server UTC", () => {
  assert.equal(DEFAULT_AUTO_EXIT_CUTOFF, "20:00");
  assert.equal(parseCleanupCutoff("16:30"), "16:30:00");
  assert.throws(() => parseCleanupCutoff("24:00"));
  assert.throws(() => parseCleanupCutoff("20:60"));
  assert.throws(() => parseCleanupCutoff("8:00"));
  assert.deepEqual(makeCleanupClock(new Date("2026-12-11T14:29:59Z")), {
    today: "2026-12-11", nowTime: "19:59:59", cutoffTime: "20:00:00", dueToday: false,
  });
  assert.equal(makeCleanupClock(new Date("2026-12-11T14:30:00Z")).dueToday, true);
  assert.equal(makeCleanupClock(new Date("2026-12-11T18:30:00Z")).today, "2026-12-12");
});

test("today's open log is not auto-exited before 20:00 IST", () => {
  const before = makeCleanupClock(new Date("2026-12-11T14:25:00Z"));
  const after = makeCleanupClock(new Date("2026-12-11T14:35:00Z"));
  const item = { entryDate: "2026-12-11", entryTime: "09:12:00", exitDate: null, exitTime: null };
  assert.equal(eligibleForAutomaticExit(item, before), false);
  assert.equal(eligibleForAutomaticExit(item, after), true);
});

test("past-day open logs are recoverable without closing invalid or already-exited logs", () => {
  const now = makeCleanupClock(new Date("2026-12-11T09:00:00Z"));
  const valid = { entryDate: "2026-12-09", entryTime: "12:01:00", exitDate: null, exitTime: null };
  assert.equal(eligibleForAutomaticExit(valid, now), true);
  assert.equal(eligibleForAutomaticExit({ ...valid, exitDate: "2026-12-09" }, now), false);
  assert.equal(eligibleForAutomaticExit({ ...valid, exitTime: "20:00:00" }, now), false);
  assert.equal(eligibleForAutomaticExit({ ...valid, entryDate: null }, now), false);
  assert.equal(eligibleForAutomaticExit({ ...valid, entryTime: null }, now), false);
  assert.equal(eligibleForAutomaticExit({ ...valid, entryDate: "2026-12-12" }, now), false);
  assert.equal(eligibleForAutomaticExit({ ...valid, entryTime: "22:01:00" }, now), false);
});

type FakeOptions = { initial: number; review?: number; locked?: boolean; updates?: number[]; failUpdate?: boolean };
function makeFakePool(config: FakeOptions) {
  const queries: Array<{ sql: string; params?: unknown }> = [];
  let currentEligible = config.initial;
  const updates = [...(config.updates || [])];
  let transactionsStarted = 0;
  let commits = 0;
  let rollbacks = 0;
  let releases = 0;
  const connection = {
    async query(sql: string, params?: unknown) {
      queries.push({ sql, params });
      if (sql.includes("GET_LOCK(")) return [[{ acquired: config.locked === false ? 0 : 1 }]];
      if (sql.includes("RELEASE_LOCK(")) return [[{ released: 1 }]];
      if (sql.startsWith("SELECT COUNT(*) AS total FROM logs WHERE exit_date IS NULL AND")) return [[{ total: currentEligible }]];
      if (sql.startsWith("SELECT COUNT(*) AS total FROM logs WHERE (exit_date IS NULL")) return [[{ total: config.review || 0 }]];
      if (sql.startsWith("UPDATE logs")) {
        if (config.failUpdate) throw new Error("Simulated database failure");
        const changed = updates.shift() ?? 0;
        currentEligible = Math.max(0, currentEligible - changed);
        return [{ affectedRows: changed }];
      }
      throw new Error("Unexpected SQL: " + sql);
    },
    async beginTransaction() { transactionsStarted++; },
    async commit() { commits++; },
    async rollback() { rollbacks++; },
    release() { releases++; },
  };
  const pool = { async getConnection() { return connection; } } as unknown as Pick<Pool, "getConnection">;
  return { pool, queries, state: () => ({ transactionsStarted, commits, rollbacks, releases, currentEligible }) };
}
const now = new Date("2026-12-11T14:35:00Z");

test("dry-run reads counts but never obtains a lock or updates attendance", async () => {
  const fake = makeFakePool({ initial: 4, review: 2 });
  const result = await runAttendanceCleanup(fake.pool, { mode: "dry-run", now });
  assert.equal(result.eligibleBefore, 4);
  assert.equal(result.eligibleRemaining, 4);
  assert.equal(result.closed, 0);
  assert.equal(result.reviewNeeded, 2);
  assert.ok(fake.queries.every((item) => item.sql.startsWith("SELECT ")));
  assert.equal(fake.state().transactionsStarted, 0);
  assert.equal(fake.state().releases, 1);
});

test("apply requires explicit enablement before acquiring a connection", async () => {
  const fake = makeFakePool({ initial: 1 });
  await assert.rejects(() => runAttendanceCleanup(fake.pool, { mode: "apply", now }), /explicitly enabled/);
  assert.deepEqual(fake.queries, []);
});

test("apply acquires a MySQL advisory lock and closes bounded rows atomically", async () => {
  const fake = makeFakePool({ initial: 3, updates: [3] });
  const result = await runAttendanceCleanup(fake.pool, { mode: "apply", now, enabled: true });
  assert.equal(result.closed, 3);
  assert.equal(result.eligibleRemaining, 0);
  const update = fake.queries.find((x) => x.sql.startsWith("UPDATE "));
  assert.ok(update);
  assert.match(update.sql, /SET exit_date = entry_date, exit_time = \?/);
  assert.match(update.sql, /exit_date IS NULL AND exit_time IS NULL/);
  assert.match(update.sql, new RegExp("LIMIT " + CLEANUP_BATCH_SIZE));
  assert.deepEqual(update.params, ["20:00:00", "20:00:00", "2026-12-11", "2026-12-11", "20:05:00", "20:00:00"]);
  assert.deepEqual(fake.state(), {
    transactionsStarted: 1, commits: 1, rollbacks: 0, releases: 1, currentEligible: 0,
  });
});

test("retry is idempotent when all eligible rows have already been closed", async () => {
  const fake = makeFakePool({ initial: 0, updates: [0] });
  const result = await runAttendanceCleanup(fake.pool, { mode: "apply", now, enabled: true });
  assert.equal(result.closed, 0);
  assert.equal(result.eligibleRemaining, 0);
  assert.equal(fake.state().commits, 1);
});

test("locked jobs fail closed; SQL errors rollback and release connection and lock", async () => {
  const busy = makeFakePool({ initial: 2, locked: false });
  await assert.rejects(() => runAttendanceCleanup(busy.pool, { mode: "apply", now, enabled: true }), /already running/);
  assert.equal(busy.state().transactionsStarted, 0);
  assert.equal(busy.state().releases, 1);

  const failure = makeFakePool({ initial: 2, failUpdate: true });
  await assert.rejects(() => runAttendanceCleanup(failure.pool, { mode: "apply", now, enabled: true }), /Simulated database failure/);
  assert.equal(failure.state().commits, 0);
  assert.equal(failure.state().rollbacks, 1);
  assert.equal(failure.state().releases, 1);
  assert.equal(failure.queries.filter((x) => x.sql.includes("RELEASE_LOCK(")).length, 1);
});

test("batch limit reports leftover candidates instead of deleting or overwriting data", async () => {
  const fake = makeFakePool({ initial: 5500, updates: Array(20).fill(CLEANUP_BATCH_SIZE) });
  const result = await runAttendanceCleanup(fake.pool, { mode: "apply", now, enabled: true });
  assert.equal(result.closed, 5000);
  assert.equal(result.eligibleRemaining, 500);
  assert.equal(result.moreBatchesNeeded, true);
  assert.ok(fake.queries.every((item) => !/\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i.test(item.sql)));
});
