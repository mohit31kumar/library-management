import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/server/auth/session";
import { isDeveloper } from "@/server/developer/auth";
import { deleteWorkspaceItem } from "@/server/developer/workspace";

export const runtime = "nodejs";
const schema = z.object({ path: z.string().min(1).max(1024) });
export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isDeveloper(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden." }, { status: 403, headers });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid path." }, { status: 400, headers });
  try {
    await deleteWorkspaceItem(input.data.path);
    return NextResponse.json({ success: true, message: "Item deleted successfully." }, { headers });
  } catch {
    return NextResponse.json({ error: "Cannot delete item. Check permissions and path." }, { status: 400, headers });
  }
}
