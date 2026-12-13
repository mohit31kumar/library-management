import assert from "node:assert/strict";
import test from "node:test";
import { parseReportSelection, reportFilename, formatReportInstant, buildAnalyticsReport } from "../src/features/analytics/reports/report-model";
import { fixtureNow, reportFixture } from "./fixtures/analytics-report";

test("report selection defaults to today in IST and validates independent past calendar dates", () => {
  assert.deepEqual(parseReportSelection(new URLSearchParams(),fixtureNow),{range:"30d",calendarDate:"2026-12-13"});
  assert.deepEqual(parseReportSelection(new URLSearchParams("range=90d&date=2026-11-30"),fixtureNow),{range:"90d",calendarDate:"2026-11-30"});
  for (const query of ["range=365d","date=2026-12-14","date=2026-02-30","date=0999-12-31","date="]) {
    assert.equal(parseReportSelection(new URLSearchParams(query),fixtureNow),null);
  }
});
test("shared report preserves all dates, cross-day exits, unknown comparisons and independent calendar selection", () => {
  const report=reportFixture();
  assert.equal(report.analytics.daily.length,90);
  assert.equal(report.analytics.daily.at(-2)?.entries,999);
  assert.equal(report.summary.find(r=>r.label==="Check-outs")?.value,995);
  assert.equal(report.summary.find(r=>r.label==="Entry growth")?.value,null);
  assert.deepEqual(report.selectedDay,{day:"2026-11-30",entries:3,uniques:2,exits:4});
  assert.equal(report.outcomes.reduce((sum,row)=>sum+row.count,0),1000);
  assert.match(reportFilename(report,"xlsx"),/calendar-2026-11-30\.xlsx$/);
  assert.match(formatReportInstant(report.generatedAt),/IST$/);
  assert.throws(()=>buildAnalyticsReport({...report.selection,calendarDate:"2026-10-01"},report.analytics,report.calendar,fixtureNow),/does not match/);
});
