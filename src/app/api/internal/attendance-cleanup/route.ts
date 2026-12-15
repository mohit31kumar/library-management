import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPool } from "@/server/db/client";
import { runAttendanceCleanup } from "@/server/attendance/cleanup-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };
const schema = z.object({ mode: z.enum(["dry-run", "apply"]).default("dry-run") }).strict();

/** Dedicated machine-to-machine secret; never accept admin/kiosk/browser cookies. */
function validCronToken(authorization: string | null): boolean {
  const secret = process.env.ATTENDANCE_CLEANUP_CRON_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith("replace-") || [process.env.SESSION_SECRET,process.env.ADMIN_SESSION_SECRET,process.env.DEVELOPER_SESSION_SECRET].includes(secret) || !authorization?.startsWith("Bearer ")) return false;
  const presented = authorization.slice("Bearer ".length);
  if (!presented || presented.length > 512) return false;
  const actual = createHash("sha256").update(presented).digest();
  const expected = createHash("sha256").update(secret).digest();
  return timingSafeEqual(actual, expected);
}

export async function POST(request: NextRequest) {
  if (process.env.ATTENDANCE_CLEANUP_CRON_ENABLED !== "true") {
    return NextResponse.json({ error: "Cleanup job disabled." }, { status: 404, headers });
  }
  if (!validCronToken(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  }
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Expected JSON { mode: 'dry-run' or 'apply' }." }, { status: 400, headers });
  try {
    const report = await runAttendanceCleanup(getPool(), {
      mode: input.data.mode,
      trigger: "manual",
      enabled: process.env.ATTENDANCE_CLEANUP_CRON_ENABLED === "true",
    });
    return NextResponse.json(report, { headers });
  } catch {
    // Never expose raw database or environment errors in cron API responses.
    return NextResponse.json({ error: "Cleanup job failed or another worker is active." }, { status: 503, headers });
  }
}
