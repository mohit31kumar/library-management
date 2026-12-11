import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated } from "@/server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: NextRequest) {
  const valid = isAuthenticated(request);
  return NextResponse.json({ success: valid }, { headers: { "Cache-Control": "no-store" } });
}
