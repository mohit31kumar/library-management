import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAdmin } from "@/server/auth/admin-session";
import { sameOrigin } from "@/server/auth/session";
import { getPool } from "@/server/db/client";
import { settingsSnapshot, scheduleOperatingHours } from "@/server/settings/operating-hours";
import { validHours } from "@/features/attendance/operating-hours";
import type { RowDataPacket } from "mysql2/promise";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control":"no-store" };
const input = z.object({ openingTime:z.string(), closingTime:z.string() }).strict().refine(v=>validHours(v.openingTime,v.closingTime));
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({error:"Unauthorized"},{status:401,headers});
  try {
    const db = getPool();
    const [history] = await db.query<RowDataPacket[]>("SELECT id,trigger_type,DATE_FORMAT(target_date,'%Y-%m-%d') AS target_date,DATE_FORMAT(started_at,'%Y-%m-%dT%H:%i:%sZ') AS started_at,DATE_FORMAT(finished_at,'%Y-%m-%dT%H:%i:%sZ') AS finished_at,status,eligible_before,closed,eligible_remaining,review_needed FROM library_cleanup_runs ORDER BY id DESC LIMIT 30");
    return NextResponse.json({...await settingsSnapshot(db),history},{headers});
  } catch { return NextResponse.json({error:"Library settings unavailable. Verify database migration."},{status:503,headers}); }
}
export async function POST(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({error:"Unauthorized"},{status:401,headers});
  if (!sameOrigin(request)) return NextResponse.json({error:"Forbidden"},{status:403,headers});
  const parsed = input.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return NextResponse.json({error:"Choose opening and closing times in order (same day)."},{status:400,headers});
  try { return NextResponse.json(await scheduleOperatingHours(getPool(),parsed.data.openingTime,parsed.data.closingTime),{headers}); }
  catch { return NextResponse.json({error:"Could not save the schedule. Refresh and retry."},{status:503,headers}); }
}
