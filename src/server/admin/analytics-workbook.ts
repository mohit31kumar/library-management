import "server-only";
import ExcelJS from "exceljs";
import { type AnalyticsReport, formatReportInstant } from "@/features/analytics/reports/report-model";
import { attendanceIntensity } from "@/features/analytics/calendar-model";
import { styleSheet, workbookColors, workbookDate, workbookText } from "./workbook-style";

type Row = ExcelJS.CellValue[];
const heatColors=["FFF1F5F9","FFDBEAFE","FF93C5FD","FF2563EB","FF1E40AF"];
export async function buildAnalyticsWorkbook(report:AnalyticsReport):Promise<Uint8Array> {
  const book=new ExcelJS.Workbook(),a=report.analytics;
  book.creator="Poornima University Library";
  book.title="Library Attendance Analytics";
  book.created=new Date(report.generatedAt);
  book.modified=book.created;
  function sheet(name:string,header:string[],rows:Row[],formats:Record<number,string>={}) {
    const s=book.addWorksheet(name,{properties:{tabColor:{argb:workbookColors.blue}}});
    s.addRow(header);s.addRows(rows);styleSheet(s);
    for(const [i,format] of Object.entries(formats))s.getColumn(Number(i)).numFmt=format;
    return s;
  }
  const summary=book.addWorksheet("Summary",{properties:{tabColor:{argb:workbookColors.navy}}});
  summary.mergeCells("A1:C1");summary.getCell("A1").value="POORNIMA UNIVERSITY | LIBRARY ATTENDANCE ANALYTICS";
  summary.getCell("A1").font={bold:true,size:14,color:{argb:workbookColors.white}};
  summary.getCell("A1").fill={type:"pattern",pattern:"solid",fgColor:{argb:workbookColors.navy}};summary.getRow(1).height=28;
  summary.addRow(["Reporting period",a.period.start+" – "+a.period.end,"IST"]);
  summary.addRow(["Previous period",report.previousPeriod.start+" – "+report.previousPeriod.end,"IST"]);
  summary.addRow(["Calendar date",workbookDate(report.selection.calendarDate),report.calendar.month]);
  summary.getCell("B4").numFmt="yyyy-mm-dd";
  summary.addRow(["Data collected",formatReportInstant(a.updatedAt),""]);
  summary.addRow(["Report generated",formatReportInstant(report.generatedAt),""]);
  summary.addRow(["Metric","Value","Scope"]);
  for(const m of report.summary){
    const row=summary.addRow([m.label,m.value===null?null:m.unit==="%"?m.value/100:m.value,m.scope]);
    if(m.unit==="%")row.getCell(2).numFmt="0.0%";
    else if(m.unit==="min")row.getCell(2).numFmt='0 "min"';
    else row.getCell(2).numFmt="#,##0";
  }
  styleSheet(summary,7,summary.rowCount);
  summary.getColumn(1).width=36;summary.getColumn(2).width=33;summary.getColumn(3).width=46;
  summary.addRow([]);summary.addRow(["Interpretation notes (blank numeric cells = N/A)"]).font={bold:true,size:12};
  for(const note of report.notes){
    const row=summary.addRow([note]);summary.mergeCells(row.number,1,row.number,3);
    row.getCell(1).alignment={wrapText:true,vertical:"middle"};row.height=32;
  }
  const roles=new Map(a.byRole.map(d=>[d.day,d]));
  sheet("Daily Trends",["Date (IST)","Check-ins","Check-outs","Distinct visitors","Student check-ins","Faculty check-ins","Unspecified check-ins"],a.daily.map(d=>{
    const role=roles.get(d.day);
    return [workbookDate(d.day),d.entries,d.exits,d.uniques,role?.Student??0,role?.Faculty??0,role?.Unspecified??0];
  }),{1:"yyyy-mm-dd",2:"#,##0",3:"#,##0",4:"#,##0",5:"#,##0",6:"#,##0",7:"#,##0"});
  const total=a.roles.reduce((sum,d)=>sum+d.entries,0);
  sheet("Visitor Breakdown",["Role","Check-ins","Share of check-ins"],a.roles.map(d=>[workbookText(d.role),d.entries,total?d.entries/total:0]),{2:"#,##0",3:"0.0%"});
  sheet("Hourly Activity",["Hour (IST)","Check-ins","Check-outs"],a.hourly.map(d=>[d.hour/24,d.entries,d.exits]),{1:"hh:mm",2:"#,##0",3:"#,##0"});
  const max=Math.max(0,...report.calendar.days.map(d=>d.entries));
  const calendar=sheet("Attendance Calendar",["Date (IST)","Check-ins","Check-outs","Unique visitors","Selected date","Relative intensity (0–4)"],report.calendar.days.map(d=>[
    workbookDate(d.day),d.entries,d.exits,d.uniques,d.day===report.selectedDay.day?"Selected":"",attendanceIntensity(d.entries,max)
  ]),{1:"yyyy-mm-dd",2:"#,##0",3:"#,##0",4:"#,##0",6:"0"});
  for(let i=0;i<report.calendar.days.length;i++){
    const d=report.calendar.days[i],level=attendanceIntensity(d.entries,max),cell=calendar.getCell(i+2,2);
    cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:heatColors[level]}};
    if(level>=3)cell.font={bold:true,color:{argb:"FFFFFFFF"}};
    if(d.day===report.selectedDay.day)calendar.getCell(i+2,5).font={bold:true,color:{argb:workbookColors.blue}};
  }
  sheet("Departments",["Student branch (top six)","Check-ins"],a.departments.map(d=>[workbookText(d.name),d.visits]),{2:"#,##0"});
  sheet("Visit Outcomes",["Outcome (visits started in period)","Visits"],report.outcomes.map(d=>[d.label,d.count]),{2:"#,##0"});
  sheet("Busiest Days",["Date (IST)","Check-ins","Distinct visitors"],a.topDays.map(d=>[workbookDate(d.day),d.entries,d.uniques]),{1:"yyyy-mm-dd",2:"#,##0",3:"#,##0"});
  sheet("Anomalies",["Record review","Count","Scope / detail"],a.alerts.map(d=>[workbookText(d.title),d.count,workbookText(d.detail)]),{2:"#,##0"});
  return new Uint8Array(await book.xlsx.writeBuffer());
}
