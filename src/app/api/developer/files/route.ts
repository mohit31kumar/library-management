import { NextRequest, NextResponse } from "next/server";
import { isDeveloper } from "@/server/developer/auth";
import { listWorkspace } from "@/server/developer/workspace";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isDeveloper(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  const requestedPath = request.nextUrl.searchParams.get("path") ?? "";
  try {
    return NextResponse.json(await listWorkspace(requestedPath), { headers });
  } catch {
    return NextResponse.json({ error: "Cannot list directory. Check workspace and path." }, { status: 400, headers });
  }
}
