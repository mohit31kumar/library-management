import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildAnalyticsPdf } from "../src/features/analytics/reports/pdf-report";
import { reportFixture } from "./fixtures/analytics-report";

test("PDF renders complete analytics sections, peak dates and selected calendar instead of sampling",()=>{
  const pdf=buildAnalyticsPdf(reportFixture(),readFileSync("public/student-legacy/logo.png"));
  const body=Buffer.from(pdf).toString("latin1");
  assert.ok(body.startsWith("%PDF-"));
  for(const phrase of ["Executive summary","Daily check-ins and check-outs","Distinct visitors by day","Visitor breakdown","Hourly inflow and outflow","Busiest dates","2026-12-12","999","2026-12-13","Calendar and selected day","2026-11-30","Visit outcomes","Attendance records to review","Interpretation notes","Generated","Page 1 /"])assert.ok(body.includes(phrase),phrase);
  assert.ok(!body.includes("sampled for long ranges"));
});
test("PDF handles empty data and all supported ranges",()=>{
  for(const range of ["7d","30d","90d"] as const){
    const body=Buffer.from(buildAnalyticsPdf(reportFixture(range,true))).toString("latin1");
    assert.ok(body.includes("No recorded events in this scope."));
    assert.ok(body.includes("N/A"));
    assert.ok(body.includes("Selected date"));
  }
});
