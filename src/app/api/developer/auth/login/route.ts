import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin, HTTP_SESSION_COOKIE } from "@/server/auth/session";
import {
  developerPanelEnabled,
  DEVELOPER_COOKIE,
  issueDeveloperSession,
  verifyDeveloperCredentials,
} from "@/server/developer/auth";
import {
  checkDeveloperLoginLimit,
  failDeveloperLogin,
  clearDeveloperLoginLimit,
} from "@/server/developer/limiter";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
const inputSchema = z.object({
  id: z.string().max(100),
  password: z.string().max(512),
});

export async function POST(request: NextRequest) {
  if (!developerPanelEnabled()) {
    return NextResponse.json(
      { error: "Developer panel is disabled." },
      { status: 403, headers },
    );
  }
  if (!sameOrigin(request))
    return NextResponse.json({ error: "Forbidden." }, { status: 403, headers });
  if (!checkDeveloperLoginLimit())
    return NextResponse.json(
      { error: "Too many failed attempts. Try again later." },
      { status: 429, headers },
    );
  const input = inputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return NextResponse.json(
      { error: "Invalid login." },
      { status: 400, headers },
    );
  try {
    if (!verifyDeveloperCredentials(input.data.id, input.data.password)) {
      failDeveloperLogin();
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401, headers },
      );
    }
    clearDeveloperLoginLimit();
    const { token, expires } = issueDeveloperSession(input.data.id);
    const response = NextResponse.json({ success: true }, { headers });
    response.cookies.set(DEVELOPER_COOKIE, token, {
      ...HTTP_SESSION_COOKIE,
      expires,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Developer login not configured." },
      { status: 503, headers },
    );
  }
}
