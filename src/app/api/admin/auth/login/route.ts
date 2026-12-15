import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminLoginAllowed, adminLoginFailed, adminLoginReset } from "@/server/auth/admin-login-limit";
import { ADMIN_COOKIE, issueAdminSession, verifyAdminCredentials } from "@/server/auth/admin-session";
import { sameOrigin, secureSessionCookie } from "@/server/auth/session";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
const schema = z.object({ id: z.string().max(100), password: z.string().max(512) });

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403, headers });
  if (!adminLoginAllowed()) return NextResponse.json({ error: "Too many failed attempts. Try again later." }, { status: 429, headers });
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid credentials" }, { status: 400, headers });
  try {
    if (!verifyAdminCredentials(body.data.id, body.data.password)) {
      adminLoginFailed();
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401, headers });
    }
    adminLoginReset();
    const { token, expires } = issueAdminSession(body.data.id);
    const response = NextResponse.json({ success: true }, { headers });
    response.cookies.set(ADMIN_COOKIE, token, { path: "/", httpOnly: true, secure: secureSessionCookie(request), sameSite: "strict", expires });
    return response;
  } catch {
    return NextResponse.json({ error: "Admin authentication is not configured." }, { status: 503, headers });
  }
}
