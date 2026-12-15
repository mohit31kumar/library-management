import { indiaClock } from "@/features/attendance/time";
import { applicableHours, shiftDay, type OperatingHours } from "@/features/attendance/operating-hours";
export const CLEANUP_BATCH_SIZE=250;
export const CLEANUP_MAX_BATCHES=20;
export type CleanupMode="dry-run"|"apply";
export type CleanupTrigger="startup"|"closing"|"manual";
export type CleanupClock={today:string;nowTime:string;cutoffTime:string;dueToday:boolean;targetDate:string};
export function makeCleanupClock(now:Date,history:readonly OperatingHours[]):CleanupClock {
  const clock=indiaClock(now);
  const cutoffTime=applicableHours(history,clock.date).closingTime+":00";
  const dueToday=clock.time>=cutoffTime;
  return {today:clock.date,nowTime:clock.time,cutoffTime,dueToday,targetDate:dueToday?clock.date:shiftDay(clock.date,-1)};
}
export function eligibleForAutomaticExit(record:{entryDate:string|null;entryTime:string|null;exitDate:string|null;exitTime:string|null},clock:CleanupClock,history:readonly OperatingHours[]):boolean {
  if(record.exitDate!==null||record.exitTime!==null||!record.entryDate||!record.entryTime||record.entryDate>clock.targetDate)return false;
  return record.entryTime<=applicableHours(history,record.entryDate).closingTime+":00";
}
