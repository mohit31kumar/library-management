import { NextRequest, NextResponse } from "next/server";
import { sameOrigin, secureSessionCookie } from "@/server/auth/session";
import { DEVELOPER_COOKIE, isDeveloper } from "@/server/developer/auth";
export const runtime = "nodejs";

export function POST(request: NextRequest) {
  if (!sameOrigin(request) || !isDeveloper(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(DEVELOPER_COOKIE, "", {
    path: "/", httpOnly: true, sameSite: "strict", secure: secureSessionCookie(request), maxAge: 0,
  });
  return response;
}
