import { NextRequest, NextResponse } from "next/server";
import { isDeveloper } from "@/server/developer/auth";
import { sameOrigin } from "@/server/auth/session";
import { uploadWorkspaceFile } from "@/server/developer/workspace";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isDeveloper(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden." }, { status: 403, headers });
  if (Number(request.headers.get("content-length") || 0) > 6 * 1024 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large." }, { status: 413, headers });
  }
  const body = await request.formData().catch(() => null);
  const file = body?.get("file");
  const folder = body?.get("path");
  if (!(file instanceof File) || typeof folder !== "string") {
    return NextResponse.json({ error: "A file and folder path are required." }, { status: 400, headers });
  }
  try {
    await uploadWorkspaceFile(folder, file);
    return NextResponse.json({ success: true, message: "File uploaded successfully." }, { headers });
  } catch (error) {
    const e = error as NodeJS.ErrnoException;
    const message = e.code === "EEXIST" ? "File already exists. Rename it and try again." :
      e instanceof Error && /Invalid file name|Upload must|Invalid path|outside workspace/.test(e.message) ? e.message :
      "Unable to upload this file.";
    return NextResponse.json({ error: message }, { status: e.code === "EEXIST" ? 409 : 400, headers });
  }
}
