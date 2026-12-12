import { NextRequest, NextResponse } from "next/server";
import { isDeveloper } from "@/server/developer/auth";
import { z } from "zod";
import { sameOrigin } from "@/server/auth/session";
import { listWorkspace, createWorkspaceItem, renameWorkspaceItem } from "@/server/developer/workspace";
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

const mutation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), path: z.string().max(1024), name: z.string().min(1).max(180), type: z.enum(["file", "folder"]) }),
  z.object({ action: z.literal("rename"), path: z.string().min(1).max(1024), name: z.string().min(1).max(180) }),
]);

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isDeveloper(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden." }, { status: 403, headers });
  const input = mutation.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid file operation." }, { status: 400, headers });
  try {
    const data = input.data;
    if (data.action === "create") await createWorkspaceItem(data.path, data.name, data.type);
    else await renameWorkspaceItem(data.path, data.name);
    return NextResponse.json({ success: true, message: data.action === "create" ? "Item created." : "Item renamed." }, { headers });
  } catch (error) {
    const e = error as NodeJS.ErrnoException;
    const conflict = e.code === "EEXIST";
    return NextResponse.json({ error: conflict ? "An item with that name already exists." : "Unable to complete file operation. Check the name, path and permissions." }, { status: conflict ? 409 : 400, headers });
  }
}
