import test from "node:test";
import { execFileSync } from "node:child_process";
test("analytics XLSX round-trips all nine worksheets, typed values, full ranges and selected calendar",()=>{
  execFileSync(process.execPath,["--conditions=react-server","--import","tsx","-e",`
    const assert=require("node:assert/strict"),ExcelJS=require("exceljs");
    const {buildAnalyticsWorkbook}=require("./src/server/admin/analytics-workbook.ts");
    const {reportFixture}=require("./tests/fixtures/analytics-report.ts");
    (async()=>{
      for(const range of ["7d","30d","90d"]){
        const report=reportFixture(range),b=new ExcelJS.Workbook();
        await b.xlsx.load(Buffer.from(await buildAnalyticsWorkbook(report)));
        assert.deepEqual(b.worksheets.map(s=>s.name),["Summary","Daily Trends","Visitor Breakdown","Hourly Activity","Attendance Calendar","Departments","Visit Outcomes","Busiest Days","Anomalies"]);
        const daily=b.getWorksheet("Daily Trends"),hour=b.getWorksheet("Hourly Activity"),calendar=b.getWorksheet("Attendance Calendar");
        assert.equal(daily.rowCount,report.analytics.period.days+1);
        assert.equal(daily.getCell(daily.rowCount-1,2).value,999);
        assert.ok(daily.getCell("A2").value instanceof Date);
        assert.equal(daily.getCell("A2").numFmt,"yyyy-mm-dd");
        assert.equal(daily.getCell("A"+daily.rowCount).value.toISOString().slice(0,10),"2026-12-13");
        assert.equal(hour.rowCount,25);
        assert.equal(hour.getCell("B24").value,1000);
        assert.equal(hour.getCell("C8").value,995);
        assert.equal(calendar.getCell("E31").value,"Selected");
        assert.equal(calendar.getCell("B31").value,3);
        assert.equal(calendar.getCell("C31").value,4);
        assert.equal(b.getWorksheet("Summary").getCell("B12").value,null);
        assert.equal(b.getWorksheet("Departments").getCell("A3").value,"'=UNTRUSTED()");
        assert.ok(daily.autoFilter);
        assert.equal(daily.views[0].state,"frozen");
      }
      const b=new ExcelJS.Workbook();await b.xlsx.load(Buffer.from(await buildAnalyticsWorkbook(reportFixture("7d",true))));
      assert.equal(b.getWorksheet("Daily Trends").rowCount,8);
      assert.equal(b.getWorksheet("Departments").rowCount,1);
    })().catch(e=>{console.error(e);process.exitCode=1});
  `],{stdio:"pipe"});
});
test("raw workbook keeps IDs as exact text, uses native dates/times, and permits empty exports",()=>{
  execFileSync(process.execPath,["--conditions=react-server","--import","tsx","-e",`
    const assert=require("node:assert/strict"),ExcelJS=require("exceljs");
    const {makeExportWorkbook}=require("./src/server/admin/excel.ts");
    (async()=>{
      const cols=["full_reg_no","name","entry_date","entry_time","exit_date","exit_time"];
      const b=new ExcelJS.Workbook();
      await b.xlsx.load(Buffer.from(await makeExportWorkbook("Logs",cols,[
        {full_reg_no:"00123",name:"=bad",entry_date:"2026-12-13",entry_time:"22:01:00"},
        {full_reg_no:1234},{full_reg_no:12345}
      ])));
      const s=b.worksheets[0];
      assert.deepEqual([s.getCell("A2").value,s.getCell("A3").value,s.getCell("A4").value],["00123","1234","12345"]);
      assert.equal(s.getCell("B2").value,"'=bad");
      assert.ok(s.getCell("C2").value instanceof Date);
      assert.equal(s.getCell("D2").numFmt,"hh:mm:ss");
      assert.equal(s.getCell("E2").value,null);
      assert.ok(s.autoFilter);
      const empty=new ExcelJS.Workbook();await empty.xlsx.load(Buffer.from(await makeExportWorkbook("Logs",cols,[])));
      assert.equal(empty.worksheets[0].rowCount,1);
    })().catch(e=>{console.error(e);process.exitCode=1});
  `],{stdio:"pipe"});
});
