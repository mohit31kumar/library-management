import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { canAttemptLogin, markFailedLogin, resetLoginAttempts } from "@/server/auth/rate-limit";
import { createSession, KIOSK_COOKIE, sameOrigin, secureSessionCookie, verifyKioskCredentials } from "@/server/auth/session";

export const runtime = "nodejs";
const inputSchema = z.object({
  id: z.string().max(100),
  pass: z.string().max(512),
});
const headers = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ success: false }, { status: 403, headers });
  if (!canAttemptLogin()) return NextResponse.json({ success: false, error: "Too many attempts. Try again later." }, { status: 429, headers });
  const body = await request.json().catch(() => null);
  const input = inputSchema.safeParse(body);
  if (!input.success) return NextResponse.json({ success: false }, { status: 400, headers });
  try {
    if (!verifyKioskCredentials(input.data.id, input.data.pass)) {
      markFailedLogin();
      return NextResponse.json({ success: false }, { status: 401, headers });
    }
    resetLoginAttempts();
    const { token, expiresAt } = createSession(input.data.id.trim());
    const response = NextResponse.json({ success: true }, { headers });
    response.cookies.set(KIOSK_COOKIE, token, {
      httpOnly: true, secure: secureSessionCookie(request),
      sameSite: "strict", path: "/", expires: expiresAt,
    });
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: "Kiosk login is not configured." },
      { status: 503, headers },
    );
  }
}
