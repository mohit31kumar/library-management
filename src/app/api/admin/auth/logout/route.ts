import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, isAdmin } from "@/server/auth/admin-session";
import { sameOrigin, secureSessionCookie } from "@/server/auth/session";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !isAdmin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(ADMIN_COOKIE, "", { path: "/", httpOnly: true, secure: secureSessionCookie(request), sameSite: "strict", maxAge: 0 });
  return response;
}
