import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { getUserHistory } from "@/server/admin/data";
import { z } from "zod";
import { isFacultyRegistration } from "@/features/attendance/validation";
import { historyRoles } from "@/server/admin/history-query";
import { pageSchema, sizeSchema, registrationSchema } from "@/server/admin/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const registration = registrationSchema.safeParse(request.nextUrl.searchParams.get("reg") || "");
  if (!registration.success) return NextResponse.json({ error: "Enter a valid registration code." }, { status: 400, headers });
  const role = z.enum(historyRoles).safeParse(request.nextUrl.searchParams.get("role") ?? "All");
  if (!role.success) return NextResponse.json({ error: "Invalid visitor role." }, { status: 400, headers });
  if (role.data === "Faculty" && !isFacultyRegistration(registration.data)) {
    return NextResponse.json({ error: "Enter the full 4- or 5-digit faculty registration number without a leading zero." }, { status: 400, headers });
  }
  const page = pageSchema.parse(request.nextUrl.searchParams.get("page") || "1");
  const size = sizeSchema.parse(request.nextUrl.searchParams.get("size") || "10");
  try { return NextResponse.json(await getUserHistory(registration.data, page, size, role.data), { headers }); }
  catch { return NextResponse.json({ error: "History unavailable." }, { status: 503, headers }); }
}
