import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isAdmin } from "@/server/auth/admin-session";
import { getAnalyticsReport } from "@/server/admin/analytics-report";
import { parseReportSelection, reportFilename } from "@/features/analytics/reports/report-model";
import { buildAnalyticsPdf } from "@/features/analytics/reports/pdf-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest) {
  if(!isAdmin(request))return NextResponse.json({error:"Unauthorized"},{status:401,headers});
  const params=request.nextUrl.searchParams,now=new Date();
  const selection=parseReportSelection(params,now);
  if(params.get("format")!=="pdf" || !selection)return NextResponse.json({error:"Choose PDF, a valid 7/30/90 day range and a current or past calendar date."},{status:400,headers});
  try {
    const report=await getAnalyticsReport(selection,now);
    const logo=await readFile(path.join(process.cwd(),"public/student-legacy/logo.png")).catch(()=>undefined);
    const bytes=buildAnalyticsPdf(report,logo);
    const body=new ArrayBuffer(bytes.byteLength);new Uint8Array(body).set(bytes);
    return new NextResponse(body,{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="'+reportFilename(report,"pdf")+'"'}});
  } catch {
    return NextResponse.json({error:"Analytics export unavailable. Please try again."},{status:503,headers});
  }
}
