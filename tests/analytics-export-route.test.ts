import test from "node:test";
import { execFileSync } from "node:child_process";

test("protected analytics and raw export routes deliver valid files, validate inputs and handle data failures",()=>{
  execFileSync(process.execPath,["--conditions=react-server","--import","tsx","-e",`
    const assert=require("node:assert/strict"),ExcelJS=require("exceljs");
    const {NextRequest}=require("next/server");
    const {issueAdminSession,ADMIN_COOKIE}=require("./src/server/auth/admin-session.ts");
    const {indiaClock}=require("./src/features/attendance/time.ts");
    const {shiftISODate}=require("./src/features/analytics/dashboard-model.ts");
    const {GET:analytics}=require("./src/app/api/admin/analytics-export/route.ts");
    const {GET:raw}=require("./src/app/api/admin/export/route.ts");
    process.env.ADMIN_LOGIN_ID="export-smoke-test";
    process.env.ADMIN_SESSION_SECRET="export-smoke-test-secret-only-for-tests";
    const cookie=ADMIN_COOKIE+"="+issueAdminSession("export-smoke-test").token;
    const today=indiaClock().date,selected=shiftISODate(today,-35),yesterday=shiftISODate(today,-1);
    const req=(pathname,query,auth=true)=>new NextRequest("http://localhost"+pathname+"?"+query,{headers:auth?{cookie}:{}});
    let mode="normal",connectionCount=0,queries=[],commits=0,rollbacks=0,releases=0;
    const row={full_reg_no:"00123",name:"Synthetic visitor",role:"Student",entry_date:yesterday,entry_time:"22:00:00",exit_date:today,exit_time:"06:00:00"};
    async function query(sql,args) {
      queries.push([sql,args]);
      if(mode==="fail" && sql.startsWith("SELECT"))throw Error("private SQL message");
      if(sql.startsWith("SELECT full_reg_no, name"))return [mode==="empty"?[]:mode==="large"?Array(20001).fill(row):[row]];
      if(sql.includes("AS entriesToday"))return [[{inside:2,entriesToday:1,exitsToday:2,staleOpen:1,mismatchedExit:0}]];
      if(sql.includes("AS avgStayMinutes"))return [[{entries:5,visitors:4,completed:3,open:2,avgStayMinutes:30,negativeDuration:0,longStay:0,offHours:0,unknownRole:0}]];
      if(sql.includes("GROUP BY entry_date, role"))return [[{day:args[1],role:"Student",entries:5}]];
      if(sql.includes("GROUP BY entry_date"))return [[{day:args[1],entries:5,uniques:4}]];
      if(sql.includes("GROUP BY exit_date"))return [[{day:args[1],exits:2}]];
      if(sql.includes("GROUP BY HOUR(entry_time)"))return [[{hour:22,entries:5}]];
      if(sql.includes("GROUP BY HOUR(exit_time)"))return [[{hour:6,entries:2}]];
      if(sql.includes("GROUP BY role"))return [[{role:"Student",entries:5}]];
      if(sql.includes("AS visits") && sql.includes("GROUP BY"))return [[{name:"Computer Science",visits:5}]];
      return [[]];
    }
    const connection={query,async commit(){commits++},async rollback(){rollbacks++},release(){releases++}};
    globalThis.__libraryConnectionCache={pool:{query,async getConnection(){connectionCount++;return connection;}}};
    const run=async()=>{
      const base="/api/admin/analytics-export";
      assert.equal((await analytics(req(base,"format=pdf",false))).status,401);
      assert.equal((await raw(req("/api/admin/export","kind=daily",false))).status,401);
      for(const invalid of ["format=csv","format=pdf&range=365d","format=xlsx&date=2026-02-30","format=pdf&date=9999-12-31"]){
        assert.equal((await analytics(req(base,invalid))).status,400);
      }
      assert.equal(connectionCount,0);assert.equal(queries.length,0);
      for(const format of ["pdf","xlsx"]){
        const response=await analytics(req(base,"format="+format+"&range=90d&date="+selected));
        assert.equal(response.status,200);
        assert.match(response.headers.get("content-disposition"),new RegExp("calendar-"+selected+"\\\\."+format));
        assert.equal(response.headers.get("cache-control"),"no-store");
        assert.equal(response.headers.get("x-content-type-options"),"nosniff");
        const bytes=Buffer.from(await response.arrayBuffer());
        if(format==="pdf"){
          assert.equal(response.headers.get("content-type"),"application/pdf");
          assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
          assert.ok(bytes.toString("latin1").includes(selected));
        }else{
          assert.equal(response.headers.get("content-type"),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
          const book=new ExcelJS.Workbook();await book.xlsx.load(bytes);
          assert.equal(book.worksheets.length,9);
          assert.equal(book.getWorksheet("Daily Trends").rowCount,91);
          assert.equal(book.getWorksheet("Hourly Activity").getCell("B24").value,5);
          assert.equal(book.getWorksheet("Hourly Activity").getCell("C8").value,2);
        }
      }
      assert.equal(commits,2);assert.equal(releases,2);
      assert.ok(queries.every(([sql])=>!/^(INSERT|UPDATE|DELETE|DROP|ALTER)/i.test(sql)));
      mode="empty";
      let response=await raw(req("/api/admin/export","kind=daily&date="+today));
      assert.equal(response.status,200);
      const empty=new ExcelJS.Workbook();await empty.xlsx.load(Buffer.from(await response.arrayBuffer()));
      assert.equal(empty.worksheets[0].rowCount,1);
      mode="normal";
      response=await raw(req("/api/admin/export","kind=daily&date="+today));
      assert.equal(response.status,200);
      const b=new ExcelJS.Workbook();await b.xlsx.load(Buffer.from(await response.arrayBuffer()));
      assert.equal(b.worksheets[0].getCell("A2").value,"00123");
      assert.equal(b.worksheets[0].getCell("F2").value.toISOString().slice(0,10),yesterday);
      assert.equal((await raw(req("/api/admin/export","kind=range&start=2024-01-01&end=2025-01-01"))).status,400);
      assert.equal((await raw(req("/api/admin/export","kind=daily&date="))).status,400);
      mode="large";
      assert.equal((await raw(req("/api/admin/export","kind=daily&date="+today))).status,413);
      mode="fail";
      response=await analytics(req(base,"format=pdf&range=7d"));
      assert.equal(response.status,503);
      assert.ok(!(await response.text()).includes("private SQL"));
      assert.equal(rollbacks,1);assert.equal(releases,3);
    };
    run().catch(e=>{console.error(e);process.exitCode=1});
  `],{stdio:"pipe"});
});
