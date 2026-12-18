import assert from "node:assert/strict";
import test from "node:test";
import type { Pool } from "mysql2/promise";
import { CLEANUP_BATCH_SIZE,eligibleForAutomaticExit,makeCleanupClock } from "../src/server/attendance/cleanup-policy";
import { runAttendanceCleanup } from "../src/server/attendance/cleanup-engine";
import { BASELINE_HOURS } from "../src/features/attendance/operating-hours";
const history=[BASELINE_HOURS,{effectiveDate:"2026-12-11",openingTime:"08:30",closingTime:"21:30"}];
const now=new Date("2026-12-11T16:05:00Z");
const item={entryDate:"2026-12-11",entryTime:"09:00:00",exitDate:null,exitTime:null};
test("startup preserves today's valid visits; closing includes them exactly at cutoff",()=>{
 const before=makeCleanupClock(new Date("2026-12-11T16:00:00Z"),history);
 assert.equal(before.dueToday,true);
 assert.equal(before.targetDate,"2026-12-11");
 const earlier=makeCleanupClock(new Date("2026-12-11T15:59:59Z"),history);
 assert.equal(earlier.targetDate,"2026-12-10");
 assert.equal(eligibleForAutomaticExit(item,earlier,history),false);
 assert.equal(eligibleForAutomaticExit(item,before,history),true);
});
test("historic closing time remains applicable after schedule changes",()=>{
 const clock=makeCleanupClock(now,history);
 assert.equal(eligibleForAutomaticExit({...item,entryDate:"2026-12-10",entryTime:"22:45:00"},clock,history),true);
 assert.equal(eligibleForAutomaticExit({...item,entryTime:"22:45:00"},clock,history),false);
 for(const partial of [{entryTime:null},{exitDate:"2026-12-11"},{exitTime:"21:30:00"},{entryDate:"2026-12-12"}])assert.equal(eligibleForAutomaticExit({...item,...partial},clock,history),false);
});
function fake(initial:number,updates:number[]=[],busy=false,fail=false){
 const queries:{sql:string;args?:unknown}[]=[];let remaining=initial,commits=0,rollbacks=0,releases=0;
 const conn={async query(sql:string,args?:unknown){
   queries.push({sql,args});
   if(sql.includes("GET_LOCK"))return [[{acquired:busy?0:1}]];
   if(sql.includes("RELEASE_LOCK"))return [[{released:1}]];
   if(sql.startsWith("SELECT DATE_FORMAT(effective_date"))return [history];
   if(sql.startsWith("INSERT INTO library_cleanup_runs"))return [{insertId:1}];
   if(sql.startsWith("UPDATE library_cleanup_runs"))return [{affectedRows:1}];
   if(sql.startsWith("SELECT COUNT")&&(sql.includes("entry_date <= ?")||sql.includes("entry_date = ?")))return [[{total:remaining}]];
   if(sql.startsWith("SELECT COUNT"))return [[{total:1}]];
   if(sql.startsWith("UPDATE logs")){if(fail)throw Error("test failure");const n=updates.shift()??0;remaining-=n;return [{affectedRows:n}];}
   throw Error("Unexpected SQL");
 },async beginTransaction(){},async commit(){commits++},async rollback(){rollbacks++},release(){releases++}};
 return {pool:{async getConnection(){return conn}} as unknown as Pick<Pool,"getConnection">,queries,state:()=>({commits,rollbacks,releases})};
}
test("dry run reads without locks or writes",async()=>{
 const f=fake(3);const r=await runAttendanceCleanup(f.pool,{mode:"dry-run",now});
 assert.equal(r.closed,0);assert.equal(r.eligibleRemaining,3);
 assert.ok(f.queries.every(q=>q.sql.startsWith("SELECT")&&!q.sql.includes("GET_LOCK")));
});
test("apply requires authorization and handles busy lock",async()=>{
 const f=fake(1,[],true);
 await assert.rejects(()=>runAttendanceCleanup(f.pool,{mode:"apply",now}),/authorized/);
 assert.equal(f.queries.length,0);
 await assert.rejects(()=>runAttendanceCleanup(f.pool,{mode:"apply",now,enabled:true}),/already running/);
 assert.equal(f.state().releases,1);
});
test("startup writes historical closing time and source, with atomic audit",async()=>{
 const f=fake(3,[3]);const r=await runAttendanceCleanup(f.pool,{mode:"apply",now,enabled:true,trigger:"startup"});
 assert.equal(r.closed,3);assert.equal(r.eligibleRemaining,0);
 const update=f.queries.find(q=>q.sql.startsWith("UPDATE logs"))!;
 assert.match(update.sql,/exit_date=entry_date, exit_time=\(SELECT closing_time FROM library_operating_hours/);
 assert.deepEqual(update.args,["startup_cleanup","2026-12-11"]);
 assert.ok(f.queries.some(q=>q.sql.includes("status='completed'")));
 assert.deepEqual(f.state(),{commits:1,rollbacks:0,releases:1});
});
test("bounded backlog reports remaining records and can be retried",async()=>{
 const f=fake(5500,Array(20).fill(CLEANUP_BATCH_SIZE));
 const r=await runAttendanceCleanup(f.pool,{mode:"apply",now,enabled:true,trigger:"closing"});
 assert.equal(r.closed,5000);assert.equal(r.eligibleRemaining,500);assert.equal(r.moreBatchesNeeded,true);
 assert.deepEqual(f.queries.find(q=>q.sql.startsWith("UPDATE logs"))?.args,["closing_cleanup","2026-12-11"]);
 const empty=fake(0);assert.equal((await runAttendanceCleanup(empty.pool,{mode:"apply",now,enabled:true})).closed,0);
});
test("failure rolls back, records failure, releases lock",async()=>{
 const f=fake(2,[],false,true);
 await assert.rejects(()=>runAttendanceCleanup(f.pool,{mode:"apply",now,enabled:true}),/test failure/);
 assert.equal(f.state().rollbacks,1);assert.equal(f.state().commits,0);
 assert.ok(f.queries.some(q=>q.sql.includes("WHERE id=? AND status='running'")));
 assert.ok(f.queries.some(q=>q.sql.includes("RELEASE_LOCK")));
});

test("immediate manual checkout uses today's IST time before closing and leaves scheduling alone", async () => {
  const f = fake(2, [2]);
  const options = { now: new Date("2026-12-11T12:00:00Z"), immediate: true, trigger: "manual" } as const;
  const preview = await runAttendanceCleanup(f.pool, { ...options, mode: "dry-run" });
  assert.equal(preview.targetDate, "2026-12-11");
  assert.equal(preview.dueToday, false);
  assert.equal(preview.eligibleBefore, 2);
  assert.ok(f.queries.every(q => q.sql.startsWith("SELECT")));
  await assert.rejects(runAttendanceCleanup(f.pool, { ...options, mode: "apply" }), /authorized/);
  await assert.rejects(runAttendanceCleanup(f.pool, { ...options, mode: "apply", enabled: true, trigger: "closing" }), /manual/);
  const result = await runAttendanceCleanup(f.pool, { ...options, mode: "apply", enabled: true });
  assert.equal(result.closed, 2);
  const update = f.queries.find(q => q.sql.startsWith("UPDATE logs"))!;
  assert.match(update.sql, /exit_date IS NULL AND exit_time IS NULL AND entry_date = \? AND entry_time BETWEEN '00:00:00' AND \?/);
  assert.deepEqual(update.args, ["17:30:00", "administrative_correction", "2026-12-11", "17:30:00"]);
});
