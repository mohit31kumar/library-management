import { NextRequest, NextResponse } from "next/server";
import { getInsideVisitors } from "@/server/attendance/operations";
import { isAuthenticated } from "@/server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!isAuthenticated(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  try {
    return NextResponse.json({ visitors: await getInsideVisitors() }, { headers });
  } catch {
    return NextResponse.json({ error: "Occupancy unavailable." }, { status: 503, headers });
  }
}
