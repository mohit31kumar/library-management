import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import {
  attendanceIntensity, calendarMonthBounds, calendarPeriod,
  fillCalendarDays, navigateCalendarMonth, validCalendarMonth,
} from "../src/features/analytics/calendar-model";

test("calendar months use IST, calendar boundaries, leap years, and Monday-first alignment", () => {
  const now = new Date("2026-12-31T18:30:00Z");
  assert.deepEqual(calendarPeriod(null, now), {
    month: "2027-01", today: "2027-01-01", start: "2027-01-01", end: "2027-01-01",
  });
  assert.deepEqual(calendarPeriod("2026-12", now), {
    month: "2026-12", today: "2027-01-01", start: "2026-12-01", end: "2026-12-31",
  });
  assert.deepEqual(calendarMonthBounds("2024-02"), { start: "2024-02-01", end: "2024-02-29", length: 29, leading: 3 });
  assert.equal(calendarMonthBounds("2025-02").length, 28);
  assert.equal(calendarMonthBounds("2026-11").leading, 6);
});

test("rejects malformed and future month inputs; traverses year boundaries", () => {
  const today = "2026-12-13";
  for (const input of ["", "2026-1", "2026-00", "2026-13", "2027-01", "0999-12", "2026-12-01", "2026-12'"]) {
    assert.equal(validCalendarMonth(input, today), false);
  }
  assert.equal(navigateCalendarMonth("2026-12", 1, today), null);
  assert.equal(navigateCalendarMonth("2026-01", -1, today), "2025-12-31");
  assert.equal(navigateCalendarMonth("2026-12", -1, today), "2026-11-30");
  assert.equal(navigateCalendarMonth("2026-11", 1, today), today);
  assert.equal(navigateCalendarMonth("1000-01", -1, today), null);
});

test("zero days and exit-only days are retained; future days omitted; intensity follows check-ins", () => {
  const days = fillCalendarDays("2026-12", "2026-12-04",
    [{day:"2026-12-02", entries:5, uniques:3}, {day:"2026-12-05", entries:99, uniques:99}],
    [{day:"2026-12-01", exits:2}, {day:"2026-12-02", exits:4}]);
  assert.deepEqual(days, [
    {day:"2026-12-01",entries:0,uniques:0,exits:2},
    {day:"2026-12-02",entries:5,uniques:3,exits:4},
    {day:"2026-12-03",entries:0,uniques:0,exits:0},
    {day:"2026-12-04",entries:0,uniques:0,exits:0},
  ]);
  assert.deepEqual([0,1,25,26,50,75,100].map(n=>attendanceIntensity(n,100)), [0,1,1,2,2,3,4]);
  assert.equal(attendanceIntensity(0,0),0);
});

test("calendar database accessor bounds both independent date aggregates and preserves role-aware uniqueness", () => {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e", `
    const assert = require("node:assert/strict");
    const { getAttendanceCalendar } = require("./src/server/admin/calendar-data.ts");
    const { calendarPeriod } = require("./src/features/analytics/calendar-model.ts");
    let calls = 0;
    globalThis.__libraryConnectionCache = { pool: { async query(sql,args) {
      calls++;
      assert.deepEqual(args, ["2026-12-01", "2026-12-13"]);
      if (sql.includes("GROUP BY entry_date")) {
        assert.match(sql, /COUNT\\(DISTINCT CONCAT\\(COALESCE\\(role,'Unknown'\\),':',full_reg_no\\)\\)/);
        return [[{day:"2026-12-13",entries:"7",uniques:"4"}]];
      }
      assert.match(sql, /exit_date BETWEEN \\? AND \\? AND exit_time IS NOT NULL GROUP BY exit_date/);
      return [[{day:"2026-12-12",exits:"2"},{day:"2026-12-13",exits:"5"}]];
    }}};
    (async () => {
      const response = await getAttendanceCalendar(calendarPeriod("2026-12",new Date("2026-12-13T10:00:00Z")));
      assert.equal(calls,2);
      assert.equal(response.days.length,13);
      assert.deepEqual(response.days.at(-1),{day:"2026-12-13",entries:7,uniques:4,exits:5});
      assert.deepEqual(response.days.at(-2),{day:"2026-12-12",entries:0,uniques:0,exits:2});
    })().catch(e=>{console.error(e);process.exitCode=1});
  `], {stdio:"pipe"});
});
