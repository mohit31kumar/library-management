import { NextRequest, NextResponse } from "next/server";
import { isAuthenticated, KIOSK_COOKIE, sameOrigin, secureSessionCookie } from "@/server/auth/session";

export const runtime = "nodejs";
export function POST(request: NextRequest) {
  if (!sameOrigin(request) || !isAuthenticated(request)) {
    return NextResponse.json({ success: false }, { status: 403 });
  }
  const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(KIOSK_COOKIE, "", {
    httpOnly: true, secure: secureSessionCookie(request),
    sameSite: "strict", path: "/", maxAge: 0,
  });
  return response;
}
