import { spawn } from "node:child_process";
import { loadEnvConfig } from "@next/env";
import { createPool,type RowDataPacket } from "mysql2/promise";
import { getDatabaseUrl } from "../src/server/db/env";
import { runAttendanceCleanup } from "../src/server/attendance/cleanup-engine";
import { makeCleanupClock } from "../src/server/attendance/cleanup-policy";
import { getHoursHistory } from "../src/server/settings/operating-hours";
import path from "node:path";
import { httpOptions } from "./http-options";
export async function startManagedServer(
  args: string[],
  env: NodeJS.ProcessEnv,

) {
  // Load the same environment as Next; explicit launcher overrides take precedence.
  Object.assign(process.env,env);
  loadEnvConfig(process.cwd(),args[0]==="dev");
  httpOptions(args, process.env, []); // Reject invalid listener options before startup recovery.
  const pool=createPool({uri:getDatabaseUrl(),connectionLimit:2,waitForConnections:true,connectTimeout:8000});
  let stopped=false,timer:ReturnType<typeof setTimeout>|undefined;
  let active:Promise<void>|undefined;
  async function drain(trigger:"startup"|"closing"){
    for(;;){
      if(stopped)return;
      const report=await runAttendanceCleanup(pool,{mode:"apply",trigger,enabled:true});
      console.log("Attendance cleanup:",JSON.stringify(report));
      if(!report.moreBatchesNeeded)return;
      if(report.closed===0)throw Error("No progress processing cleanup backlog.");
    }
  }
  // Do not serve attendance until historical recovery has completed.
  try {
    for(let attempt=0;;attempt++){
      try{await drain("startup");break;}
      catch(error){if(attempt>=2)throw error;await new Promise(r=>setTimeout(r,1500));}
    }
  }catch {
    await pool.end();
    console.error("Startup attendance recovery failed. Verify the database, run the approved migration, and restart.");
    process.exitCode=1;return;
  }
  const command = ["--import", "tsx", path.join(process.cwd(), "scripts", "serve-http.ts"), ...args];
  const child=spawn(process.execPath,command,{stdio:"inherit",env:{...process.env,...env}});
  async function tick(){
    if(stopped)return;
    let delay=15000;
    try{
      const now=new Date(), clock=makeCleanupClock(now,await getHoursHistory(pool));
      const [rows]=await pool.query<RowDataPacket[]>("SELECT id FROM library_cleanup_runs WHERE target_date=? AND status='completed' AND eligible_remaining=0 AND trigger_type IN ('startup','closing') LIMIT 1",[clock.targetDate]);
      if(!rows.length)await drain("closing");
      const close=Date.parse(clock.today+"T"+clock.cutoffTime+"+05:30");
      if(close>now.valueOf())delay=Math.min(delay,Math.max(50,close-Date.now()));
    }catch{console.error("Attendance cleanup check failed; retrying automatically.");}
    if(!stopped)timer=setTimeout(()=>{active=tick();},delay);
  }
  active=tick();
  async function stop(code:number){
    if(stopped)return;stopped=true;
    if(timer)clearTimeout(timer);
    try{await active;}finally{await pool.end();process.exitCode=code;}
  }
  for(const signal of ["SIGINT","SIGTERM"] as const)process.once(signal,()=>child.kill(signal));
  child.once("error",()=>{void stop(1);});
  child.once("exit",(code,signal)=>{void stop(code??(signal==="SIGINT"?130:signal==="SIGTERM"?143:1));});
}
