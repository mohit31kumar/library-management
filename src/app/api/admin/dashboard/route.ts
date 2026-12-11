import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { getAdminDashboard } from "@/server/admin/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  try {
    return NextResponse.json(await getAdminDashboard(), { headers });
  } catch {
    return NextResponse.json({ error: "Dashboard temporarily unavailable." }, { status: 503, headers });
  }
}
