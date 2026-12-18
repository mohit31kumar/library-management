import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { CLEANUP_BATCH_SIZE,CLEANUP_MAX_BATCHES,makeCleanupClock,type CleanupMode,type CleanupTrigger } from "./cleanup-policy";
import { closingForEntry,getHoursHistory } from "@/server/settings/operating-hours";
type CountRow=RowDataPacket&{total:number};
type LockRow=RowDataPacket&{acquired:number|null};
const LOCK_NAME="library-management:attendance:auto-exit:v1";
export type CleanupReport={mode:CleanupMode;trigger:CleanupTrigger;dateIST:string;timeIST:string;cutoffIST:string;dueToday:boolean;targetDate:string;eligibleBefore:number;closed:number;eligibleRemaining:number;reviewNeeded:number;moreBatchesNeeded:boolean};
const eligibleWhere="exit_date IS NULL AND exit_time IS NULL AND entry_date IS NOT NULL AND entry_time IS NOT NULL AND entry_date <= ? AND entry_time <= "+closingForEntry;
async function countEligible(db:PoolConnection, where:string, params:string[]) {
  const [rows]=await db.query<CountRow[]>("SELECT COUNT(*) AS total FROM logs WHERE "+where,params);
  return Number(rows[0]?.total??0);
}
async function countForReview(db:PoolConnection,today:string){
  const [rows]=await db.query<CountRow[]>("SELECT COUNT(*) AS total FROM logs WHERE (exit_date IS NULL AND exit_time IS NOT NULL) OR (exit_date IS NOT NULL AND exit_time IS NULL) OR (exit_date IS NULL AND (entry_date IS NULL OR entry_time IS NULL OR entry_date > ? OR "+closingForEntry+" IS NULL OR entry_time > "+closingForEntry+"))",[today]);
  return Number(rows[0]?.total??0);
}
/** The same engine handles startup, closing, and explicitly requested manual runs. */
export async function runAttendanceCleanup(pool:Pick<Pool,"getConnection">,options:{mode:CleanupMode;now?:Date;trigger?:CleanupTrigger;enabled?:boolean;immediate?:boolean}):Promise<CleanupReport>{
  if(options.mode==="apply"&&!options.enabled)throw Error("Apply must be explicitly authorized.");
  if(options.immediate && options.trigger !== "manual") throw Error("Immediate cleanup requires a manual trigger.");
  const trigger=options.trigger??"manual", connection=await pool.getConnection();
  let locked=false,transaction=false,runId:number|undefined;
  try {
    if(options.mode==="apply"){
      const [rows]=await connection.query<LockRow[]>("SELECT GET_LOCK(?,0) AS acquired",[LOCK_NAME]);
      if(rows[0]?.acquired!==1)throw Error("Another attendance cleanup is already running, or DB locking is unavailable.");
      locked=true;
    }
    const clock=makeCleanupClock(options.now??new Date(),await getHoursHistory(connection));
    // A manual early checkout applies only to today's visits, never to historical rows.
    const targetDate = options.immediate ? clock.today : clock.targetDate;
    const where = options.immediate
      ? "exit_date IS NULL AND exit_time IS NULL AND entry_date = ? AND entry_time BETWEEN '00:00:00' AND ? AND entry_time <= " + closingForEntry
      : eligibleWhere;
    const params = options.immediate ? [targetDate, clock.nowTime] : [targetDate];
    const exitTime = options.immediate ? "?" : closingForEntry;
    const values = options.immediate
      ? [clock.nowTime, "administrative_correction", ...params]
      : [trigger === "startup" ? "startup_cleanup" : "closing_cleanup", ...params];
    if(options.mode==="apply"){
      // A running row can only be orphaned once this worker owns the same lock.
      await connection.query("UPDATE library_cleanup_runs SET status='failed',finished_at=UTC_TIMESTAMP(3) WHERE status='running'");
      const [run]=await connection.query<ResultSetHeader>("INSERT INTO library_cleanup_runs (trigger_type,target_date,started_at,status) VALUES (?,?,UTC_TIMESTAMP(3),'running')",[trigger,targetDate]);
      runId=run.insertId;
      await connection.beginTransaction();transaction=true;
    }
    const eligibleBefore=await countEligible(connection,where,params),reviewNeeded=await countForReview(connection,clock.today);
    let closed=0,eligibleRemaining=eligibleBefore;
    if(options.mode==="apply"){
      for(let i=0;i<CLEANUP_MAX_BATCHES;i++){
        const [updated]=await connection.query<ResultSetHeader>("UPDATE logs SET exit_date=entry_date, exit_time="+exitTime+", exit_source=? WHERE "+where+" ORDER BY id LIMIT "+CLEANUP_BATCH_SIZE,
          values);
        closed+=updated.affectedRows;if(updated.affectedRows<CLEANUP_BATCH_SIZE)break;
      }
      eligibleRemaining=await countEligible(connection,where,params);
      await connection.query("UPDATE library_cleanup_runs SET status='completed',finished_at=UTC_TIMESTAMP(3),eligible_before=?,closed=?,eligible_remaining=?,review_needed=? WHERE id=?",[eligibleBefore,closed,eligibleRemaining,reviewNeeded,runId]);
      await connection.commit();transaction=false;
    }
    return {mode:options.mode,trigger,dateIST:clock.today,timeIST:clock.nowTime,cutoffIST:clock.cutoffTime,dueToday:clock.dueToday,targetDate,eligibleBefore,closed,eligibleRemaining,reviewNeeded,moreBatchesNeeded:options.mode==="apply"&&eligibleRemaining>0};
  }catch(error){
    if(transaction)await connection.rollback().catch(()=>undefined);
    if(runId!==undefined)await connection.query("UPDATE library_cleanup_runs SET status='failed',finished_at=UTC_TIMESTAMP(3) WHERE id=? AND status='running'",[runId]).catch(()=>undefined);
    throw error;
  }finally{
    if(locked)await connection.query("SELECT RELEASE_LOCK(?)",[LOCK_NAME]).catch(()=>undefined);
    connection.release();
  }
}
