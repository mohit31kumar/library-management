import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/server/auth/admin-session";
import { sameOrigin } from "@/server/auth/session";
import { parseImportWorkbook } from "@/server/admin/excel";
import { upsertPeople } from "@/server/admin/data";
import { importKinds, type ImportKind } from "@/server/admin/validation";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ kind: string }> },
) {
  const headers = { "Cache-Control": "no-store" };
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403, headers });
  const { kind: candidate } = await context.params;
  if (!importKinds.some((kind) => kind === candidate)) return NextResponse.json({ error: "Unsupported import type." }, { status: 400, headers });
  const kind = candidate as ImportKind;
  const declaredSize = Number(request.headers.get("content-length") || 0);
  if (declaredSize > 2 * 1024 * 1024 + 16_384) return NextResponse.json({ error: "Upload too large (2 MB maximum)." }, { status: 413, headers });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an .xlsx file." }, { status: 400, headers });
  let rows;
  try {
    rows = await parseImportWorkbook(kind, file);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid workbook.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
  try {
    const imported = await upsertPeople(kind, rows);
    return NextResponse.json({ success: true, imported }, { headers });
  } catch {
    return NextResponse.json({ error: "Import failed; no records were committed." }, { status: 503, headers });
  }
}
