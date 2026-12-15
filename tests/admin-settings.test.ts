import test from "node:test";
import {execFileSync} from "node:child_process";
test("admin settings API authorizes reads and next-day writes, rejects invalid and cross-origin changes",()=>{
 execFileSync(process.execPath,["--conditions=react-server","--import","tsx","-e",`
 const assert=require("node:assert/strict");
 const {NextRequest}=require("next/server");
 const {issueAdminSession,ADMIN_COOKIE}=require("./src/server/auth/admin-session.ts");
 const {indiaClock}=require("./src/features/attendance/time.ts");
 const {shiftDay}=require("./src/features/attendance/operating-hours.ts");
 const api=require("./src/app/api/admin/settings/route.ts");
 process.env.ADMIN_LOGIN_ID="test-admin";process.env.ADMIN_SESSION_SECRET="s".repeat(48);
 delete process.env.LIBRARY_HTTP_HOSTS;delete process.env.LIBRARY_HTTP_PORT;
 const cookie=ADMIN_COOKIE+"="+issueAdminSession("test-admin").token;
 const today=indiaClock().date,tomorrow=shiftDay(today,1);
 const rows=[{effectiveDate:"1000-01-01",openingTime:"07:00",closingTime:"23:00"}];let writes=0;
 globalThis.__libraryConnectionCache={pool:{async query(sql,args){
   if(sql.startsWith("SELECT id,trigger_type"))return [[]];
   if(sql.includes("SELECT DATE_FORMAT(effective_date"))return [rows];
   if(sql.startsWith("INSERT INTO library_operating_hours")){
     assert.equal(args[0],tomorrow);assert.equal(args[3],tomorrow);assert.match(sql,/UTC_TIMESTAMP/);
     writes++;rows.push({effectiveDate:args[0],openingTime:args[1].slice(0,5),closingTime:args[2].slice(0,5)});return [{affectedRows:1}];
   }
   throw Error("unexpected query");
 }}};
 function req(method="GET",body={},auth=true,origin="http://localhost:3000"){
  return new NextRequest("http://localhost:3000/api/admin/settings",{method,headers:{host:"localhost:3000",origin,...(auth?{cookie}:{}),"content-type":"application/json"},...(method==="POST"?{body:JSON.stringify(body)}:{})});
 }
 (async()=>{
  assert.equal((await api.GET(req("GET",{},false))).status,401);
  assert.equal((await api.POST(req("POST",{openingTime:"08:00",closingTime:"21:00"},true,"http://evil.test"))).status,403);
  assert.equal((await api.POST(req("POST",{openingTime:"22:00",closingTime:"08:00"}))).status,400);
  const get=await api.GET(req());assert.equal(get.status,200);assert.equal((await get.json()).current.closingTime,"23:00");
  const result=await api.POST(req("POST",{openingTime:"08:00",closingTime:"21:30"}));
  assert.equal(result.status,200);const data=await result.json();assert.equal(data.current.closingTime,"23:00");assert.equal(data.scheduled.effectiveDate,tomorrow);assert.equal(data.scheduled.closingTime,"21:30");
  assert.equal(writes,1);
 })().catch(e=>{console.error(e);process.exitCode=1});
 `],{stdio:"pipe"});
});
