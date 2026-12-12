import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { validRange } from "@/features/analytics/dashboard-model";
import { getAdminAnalytics } from "@/server/admin/analytics-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const range = validRange(request.nextUrl.searchParams.get("range"));
  if (range === null) return NextResponse.json({ error: "Invalid range. Choose 7d, 30d or 90d." }, { status: 400, headers });
  try {
    return NextResponse.json(await getAdminAnalytics(range), { headers });
  } catch {
    return NextResponse.json({ error: "Dashboard temporarily unavailable." }, { status: 503, headers });
  }
}
