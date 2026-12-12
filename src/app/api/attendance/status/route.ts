import { NextRequest, NextResponse } from "next/server";
import { parseVisitorIdentity } from "@/features/attendance/validation";
import { getVisitorStatus } from "@/server/attendance/operations";
import { isAuthenticated, sameOrigin } from "@/server/auth/session";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ success: false }, { status: 403, headers });
  const input = await request.json().catch(() => null);
  const visitor = parseVisitorIdentity(input);
  if (typeof visitor === "string") return NextResponse.json({ success: false, error: visitor }, { status: 400, headers });
  try {
    return NextResponse.json(await getVisitorStatus(visitor), { headers });
  } catch {
    return NextResponse.json({ success: false, error: "System error. Please try again." }, { status: 503, headers });
  }
}
