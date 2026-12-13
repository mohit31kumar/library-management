import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { calendarPeriod } from "@/features/analytics/calendar-model";
import { getAttendanceCalendar } from "@/server/admin/calendar-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const period = calendarPeriod(request.nextUrl.searchParams.get("month"));
  if (!period) return NextResponse.json({ error: "Choose a valid current or previous month (YYYY-MM)." }, { status: 400, headers });
  try {
    return NextResponse.json(await getAttendanceCalendar(period), { headers });
  } catch {
    return NextResponse.json({ error: "Attendance calendar temporarily unavailable." }, { status: 503, headers });
  }
}
