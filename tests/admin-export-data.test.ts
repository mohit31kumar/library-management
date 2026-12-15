import test from "node:test";
import { execFileSync } from "node:child_process";

test("raw attendance exports include cross-day recorded exits, with one row per log and bounded parameters", () => {
  execFileSync(process.execPath, ["--conditions=react-server","--import","tsx","-e", `
    const assert = require("node:assert/strict");
    const {getExportRows} = require("./src/server/admin/data.ts");
    const queries=[];
    globalThis.__libraryConnectionCache={pool:{async query(sql,args){queries.push({sql,args});return [[{full_reg_no:"00123"}]]}}};
    (async()=>{
      await getExportRows("daily","2026-12-13");
      await getExportRows("range","2026-12-10","2026-12-13");
      assert.match(queries[0].sql,/entry_date = \\? OR \\(exit_date = \\? AND exit_time IS NOT NULL\\)/);
      assert.deepEqual(queries[0].args,["2026-12-13","2026-12-13",20001]);
      assert.match(queries[1].sql,/entry_date BETWEEN \\? AND \\? OR \\(exit_date BETWEEN \\? AND \\? AND exit_time IS NOT NULL\\)/);
      assert.deepEqual(queries[1].args,["2026-12-10","2026-12-13","2026-12-10","2026-12-13",20001]);
    })().catch(err=>{console.error(err);process.exitCode=1});
  `], {stdio:"pipe"});
});

test("analytics report reads both date scopes in one repeatable, read-only transaction and releases on failure", () => {
  execFileSync(process.execPath, ["--conditions=react-server","--import","tsx","-e", `
    const assert=require("node:assert/strict");
    const {getAnalyticsReport}=require("./src/server/admin/analytics-report.ts");
    let calls=[], fail=false;
    const connection={
      async query(sql,args){calls.push([sql,args]); if(fail && sql.startsWith("SELECT"))throw Error("test failure");
        if(sql.includes("GROUP BY exit_date"))return [[{day:"2026-12-12",exits:2}]];
        return [[]];
      },
      async commit(){calls.push(["commit"])},async rollback(){calls.push(["rollback"])},release(){calls.push(["release"])}
    };
    globalThis.__libraryConnectionCache={pool:{async getConnection(){return connection}}};
    (async()=>{
      const now=new Date("2026-12-13T16:30:00Z");
      const report=await getAnalyticsReport({range:"7d",calendarDate:"2026-12-12"},now);
      assert.equal(calls[0][0],"SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      assert.equal(calls[1][0],"START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
      assert.deepEqual(calls.slice(-2).map(x=>x[0]),["commit","release"]);
      assert.equal(report.selectedDay.exits,2);
      assert.equal(report.analytics.daily.at(-2).exits,2);
      const off=calls.find(x=>x[0].includes("AS offHours"));
      assert.ok(off[0].includes("library_operating_hours"));
      assert.deepEqual(off[1],["2026-12-07","2026-12-13"]);
      fail=true;calls=[];
      await assert.rejects(getAnalyticsReport({range:"7d",calendarDate:"2026-12-12"},now),/test failure/);
      assert.deepEqual(calls.slice(-2).map(x=>x[0]),["rollback","release"]);
    })().catch(e=>{console.error(e);process.exitCode=1});
  `],{stdio:"pipe"});
});
