import assert from "node:assert/strict";
import test from "node:test";
import { applicableHours, BASELINE_HOURS, entryAllowedAt, shiftDay, validHours } from "../src/features/attendance/operating-hours";
const history = [BASELINE_HOURS, { effectiveDate:"2026-12-16", openingTime:"08:30", closingTime:"21:30" }];
test("hours validate exact minute precision and same-day ordering", () => {
  assert.equal(validHours("08:30","21:30"),true);
  for (const [a,b] of [["8:00","21:00"],["23:00","07:00"],["08:00","08:00"],["07:00","24:00"]]) assert.equal(validHours(a,b),false);
  assert.equal(entryAllowedAt("08:29:59",history[1]),false);
  assert.equal(entryAllowedAt("08:30:00",history[1]),true);
  assert.equal(entryAllowedAt("21:30:00",history[1]),false);
});
test("historic effective date never inherits future hours",()=>{
  assert.deepEqual(applicableHours(history,"2026-12-15"),BASELINE_HOURS);
  assert.deepEqual(applicableHours(history,"2026-12-16"),history[1]);
  assert.equal(shiftDay("2026-12-31",1),"2027-01-01");
  assert.throws(()=>applicableHours([],"2026-12-15"));
});
