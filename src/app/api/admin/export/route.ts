import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { getExportRows, type ExportKind } from "@/server/admin/data";
import { makeExportWorkbook } from "@/server/admin/excel";
import { dateSchema, exportKinds, rangeIsSafe } from "@/server/admin/validation";
import { indiaClock } from "@/features/attendance/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const candidate = params.get("kind");
  if (!exportKinds.some((kind) => kind === candidate)) return NextResponse.json({ error: "Invalid export type." }, { status: 400 });
  const kind = candidate as ExportKind;
  const date = params.get("date") || indiaClock().date;
  const start = params.get("start") || "";
  const end = params.get("end") || "";
  if (kind === "daily" && !dateSchema.safeParse(date).success) return NextResponse.json({ error: "Invalid date." }, { status: 400 });
  if (kind === "range" && !rangeIsSafe(start, end)) return NextResponse.json({ error: "Choose a valid range of at most 366 days." }, { status: 400 });
  try {
    const data = await getExportRows(kind, kind === "daily" ? date : start, end);
    if (!data.rows.length) return NextResponse.json({ error: "No matching records found." }, { status: 404 });
    const title = kind === "faculty" ? "Faculties" : kind === "students" ? "Students" : kind === "daily" ? "Daily Logs" : "Logs";
    const bytes = await makeExportWorkbook(title, data.columns, data.rows);
    const filename = kind === "daily" ? "daily_logs_" + date + ".xlsx" :
      kind === "range" ? "logs_" + start + "_to_" + end + ".xlsx" :
        (kind === "faculty" ? "faculties.xlsx" : "students.xlsx");
    const arrayBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(arrayBuffer).set(bytes);
    return new NextResponse(arrayBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="' + filename + '"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Export exceeds")) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }
    return NextResponse.json({ error: "Export unavailable. Please try again." }, { status: 503 });
  }
}
