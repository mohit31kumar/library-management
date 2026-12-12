import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { getActiveUsers } from "@/server/admin/data";
import { pageSchema, sizeSchema } from "@/server/admin/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const page = pageSchema.parse(request.nextUrl.searchParams.get("page") || "1");
  const size = sizeSchema.parse(request.nextUrl.searchParams.get("size") || "10");
  try { return NextResponse.json(await getActiveUsers(page, size), { headers }); }
  catch { return NextResponse.json({ error: "Active visitors unavailable." }, { status: 503, headers }); }
}
