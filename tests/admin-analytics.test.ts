import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateGrowth, fillDailySeries, fillRoleSeries, getPeriod, maskedRegistration,
  mergeHours, normalizedRoleMix, shiftISODate, validRange,
} from "../src/features/analytics/dashboard-model";

test("date range is limited to approved presets, with full IST calendar boundaries", () => {
  assert.equal(validRange(null), "30d");
  assert.equal(validRange("7d"), "7d");
  assert.equal(validRange("30d"), "30d");
  assert.equal(validRange("90d"), "90d");
  assert.equal(validRange("365d"), null);
  assert.equal(validRange(""), null);
  const d = getPeriod("7d", new Date("2026-12-12T18:40:00Z"));
  assert.deepEqual({ start: d.start, end: d.end, previousStart: d.previousStart, previousEnd: d.previousEnd }, {
    start: "2026-12-07", end: "2026-12-13", previousStart: "2026-11-30", previousEnd: "2026-12-06",
  });
  assert.equal(shiftISODate("2024-02-28", 1), "2024-02-29");
  assert.equal(shiftISODate("2024-12-31", 1), "2025-01-01");
});

test("missing attendance dates remain zero and distinct visitors never become entry totals", () => {
  const filled = fillDailySeries("2026-12-10", 3, [{ day: "2026-12-11", entries: 5, uniques: 3 }]);
  assert.deepEqual(filled, [
    { day: "2026-12-10", entries: 0, uniques: 0, exits: 0 },
    { day: "2026-12-11", entries: 5, uniques: 3, exits: 0 },
    { day: "2026-12-12", entries: 0, uniques: 0, exits: 0 },
  ]);
  const roles = fillRoleSeries(filled, [
    { day: "2026-12-11", role: "Student", entries: 3 },
    { day: "2026-12-11", role: "Faculty", entries: 1 },
    { day: "2026-12-11", role: null, entries: 1 },
  ]);
  assert.deepEqual(roles[1], { day: "2026-12-11", Student: 3, Faculty: 1, Unspecified: 1 });
  assert.equal(roles[0].Student, 0);
});

test("visitor role distribution retains records with absent roles", () => {
  assert.deepEqual(normalizedRoleMix([
    { role: "Student", entries: 10 },
    { role: "Faculty", entries: 3 },
    { role: null, entries: 2 },
  ]), [
    { role: "Student", entries: 10 },
    { role: "Faculty", entries: 3 },
    { role: "Unspecified", entries: 2 },
  ]);
});

test("hourly inflow/outflow aligns using actual clock hour rather than array index", () => {
  const hours = mergeHours([{ hour: 9, entries: 15 }], [{ hour: 9, entries: 11 }, { hour: 13, entries: 4 }]);
  assert.equal(hours.length, 24);
  assert.equal(mergeHours([{hour:22,entries:4}], [{hour:6,entries:2}])[22].entries, 4);
  assert.equal(mergeHours([], [{hour:6,entries:2}])[6].exits, 2);
  assert.deepEqual(hours.find((v) => v.hour === 9), { hour: 9, label: "9 AM", entries: 15, exits: 11 });
  assert.equal(hours.find((v) => v.hour === 13)?.exits, 4);
});

test("growth only shows a percentage when previous period has a real baseline", () => {
  assert.equal(calculateGrowth(110, 100), 10);
  assert.equal(calculateGrowth(50, 100), -50);
  assert.equal(calculateGrowth(0, 0), null);
  assert.equal(calculateGrowth(30, 0), null);
  assert.equal(maskedRegistration("202600123"), "•••123");
});

test("daily event totals retain exit-only days and exclude exits outside the period", () => {
  assert.deepEqual(fillDailySeries("2026-12-10", 2, [], [
    {day:"2026-12-09",exits:7}, {day:"2026-12-11",exits:3}, {day:"2026-12-12",exits:6},
  ]), [
    {day:"2026-12-10",entries:0,uniques:0,exits:0},
    {day:"2026-12-11",entries:0,uniques:0,exits:3},
  ]);
});
