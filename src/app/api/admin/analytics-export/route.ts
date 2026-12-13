import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isAdmin } from "@/server/auth/admin-session";
import { getAnalyticsReport } from "@/server/admin/analytics-report";
import { parseReportSelection, reportFilename } from "@/features/analytics/reports/report-model";
import { buildAnalyticsWorkbook } from "@/server/admin/analytics-workbook";
import { buildAnalyticsPdf } from "@/features/analytics/reports/pdf-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest) {
  if(!isAdmin(request))return NextResponse.json({error:"Unauthorized"},{status:401,headers});
  const params=request.nextUrl.searchParams,now=new Date();
  const selection=parseReportSelection(params,now);
  const format=params.get("format");
  if((format!=="pdf" && format!=="xlsx") || !selection)return NextResponse.json({error:"Choose PDF or XLSX, a valid 7/30/90 day range and a current or past calendar date."},{status:400,headers});
  try {
    const report=await getAnalyticsReport(selection,now);
    const bytes=format==="pdf"
      ? buildAnalyticsPdf(report,await readFile(path.join(process.cwd(),"public/student-legacy/logo.png")).catch(()=>undefined))
      : await buildAnalyticsWorkbook(report);
    const body=new ArrayBuffer(bytes.byteLength);new Uint8Array(body).set(bytes);
    return new NextResponse(body,{headers:{...headers,"Content-Type":format==="pdf"?"application/pdf":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="'+reportFilename(report,format)+'"'}});
  } catch {
    return NextResponse.json({error:"Analytics export unavailable. Please try again."},{status:503,headers});
  }
}
