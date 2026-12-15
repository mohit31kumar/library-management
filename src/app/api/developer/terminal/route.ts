import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDeveloper } from "@/server/developer/auth";
import { sameOrigin } from "@/server/auth/session";
import { developerTerminalMode, localTerminalAllowed } from "@/server/developer/policy";
import { runLocalCommand } from "@/server/developer/terminal";

export const runtime = "nodejs";
const inputSchema = z.object({ command: z.string().max(1000), cwd: z.string().max(1024).default("") });
export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isDeveloper(request)) return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ success: false, error: "Forbidden." }, { status: 403, headers });
  const mode = developerTerminalMode();
  const permitted = mode === "lan" ? request.nextUrl.protocol === "https:" : localTerminalAllowed({
    enabled: mode === "local",
    nodeEnv: process.env.NODE_ENV,
    hostname: request.nextUrl.hostname,
    origin: request.headers.get("origin"),
    expectedOrigin: process.env.APP_ORIGIN || request.nextUrl.origin,
  });
  if (!permitted) {
    return NextResponse.json({
      success: false, output: "", error: "Enable the terminal for loopback development or HTTPS LAN mode.",
    }, { status: 403, headers });
  }
  const body = inputSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ success: false, error: "Invalid command." }, { status: 400, headers });
  try {
    const result = await runLocalCommand(body.data.command, body.data.cwd);
    return NextResponse.json(result, { headers });
  } catch {
    return NextResponse.json({
      success: false, output: "", error: "Command failed, timed out or exceeded its output limit.", return_code: 1,
    }, { status: 400, headers });
  }
}
