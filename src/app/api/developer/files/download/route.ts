import { NextRequest, NextResponse } from "next/server";
import { isDeveloper } from "@/server/developer/auth";
import { downloadWorkspaceFile } from "@/server/developer/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isDeveloper(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  try {
    const { name, data } = await downloadWorkspaceFile(request.nextUrl.searchParams.get("path") ?? "");
    const encoded = encodeURIComponent(name);
    const bytes = new Uint8Array(data.length);
    bytes.set(data);
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": "attachment; filename=\"download\"; filename*=UTF-8''" + encoded,
        "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not download this file." }, { status: 400, headers });
  }
}
