import { jsPDF } from "jspdf";
import { attendanceIntensity, calendarMonthBounds } from "../calendar-model";
import { formatReportInstant, type AnalyticsReport } from "./report-model";

type RGB = [number, number, number];
const navy: RGB = [26, 50, 79], blue: RGB = [37, 99, 235], teal: RGB = [13, 148, 136];
const amber: RGB = [180, 109, 27], muted: RGB = [79, 97, 120], line: RGB = [223, 231, 240];
const pale: RGB = [246, 248, 252];
const colorScale: RGB[] = [[241,245,249],[219,234,254],[147,197,253],[37,99,235],[30,64,175]];
const M = 14, W = 182, bottom = 277;
const number = (n: number|null) => n === null ? "N/A" : new Intl.NumberFormat("en-IN",{maximumFractionDigits:1}).format(n);
const text = (v: string) => v.replace(/[–—]/g,"-").replace(/·/g," / ").replace(/•••/g,"***");
type Column = { title: string; width: number; align?: "left" | "right" };
type Series = { label: string; color: RGB; values: number[] };

class ReportPdf {
  readonly pdf = new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:false});
  y = 40;
  constructor(private report: AnalyticsReport, private logo?: Uint8Array) {
    this.pdf.setProperties({title:"Poornima University | Library attendance analytics",author:"Poornima University Library",subject:"Attendance report (IST)"});
    this.pdf.setCreationDate(new Date(report.generatedAt));
  }
  font(size=10, bold=false, color: RGB=navy) {
    this.pdf.setFont("helvetica",bold?"bold":"normal");this.pdf.setFontSize(size);this.pdf.setTextColor(...color);
  }
  page(title?:string) {
    const p=this.pdf;
    if (title) p.addPage();
    p.setFillColor(...navy);p.rect(0,0,210,5,"F");
    let left=M;
    if(this.logo?.length) {
      p.addImage(this.logo,"PNG",M,9,15,15);
      left+=20;
    }
    this.font(12,true);p.text("POORNIMA UNIVERSITY",left,15);
    this.font(9,false,muted);p.text("Library Management | Attendance Analytics",left,21);
    this.font(8,false,muted);p.text(this.report.analytics.period.start+" to "+this.report.analytics.period.end+"  |  IST",M,30);
    p.setDrawColor(...line);p.line(M,34,196,34);
    this.y=42;
    if(title)this.heading(title);
  }
  heading(title:string) {
    this.ensure(12);
    this.font(15,true);this.pdf.text(text(title),M,this.y);this.y+=8;
  }
  subheading(title:string) {
    this.ensure(10);
    this.font(11,true);this.pdf.text(text(title),M,this.y);this.y+=6;
  }
  ensure(height:number) {
    if(this.y+height>bottom)this.page("Continued");
  }
  paragraph(value:string, size=9) {
    this.font(size,false,muted);
    const lines=this.pdf.splitTextToSize(text(value),W) as string[];
    for(const row of lines) {this.ensure(5);this.font(size,false,muted);this.pdf.text(row,M,this.y);this.y+=4.5;}
    this.y+=2;
  }
  table(title:string, columns:Column[], rows:string[][]) {
    const p=this.pdf;
    const header=(continued=false)=>{
      this.ensure(18);this.subheading(title+(continued?" (continued)":""));
      p.setFillColor(...navy);p.roundedRect(M,this.y, W,7,1,1,"F");this.font(8,true,[255,255,255]);let x=M;
      for(const c of columns){p.text(text(c.title),x+(c.align==="right"?c.width-2:2),this.y+4.8,{align:c.align??"left"});x+=c.width;}
      this.y+=7;
    };
    header();
    if(!rows.length){this.paragraph("No recorded data for the selected scope.");return;}
    rows.forEach((row,i)=>{
      this.font(10,false);
      const cells=row.map((v,j)=>p.splitTextToSize(text(v),columns[j].width-4) as string[]);
      const height=Math.max(8.5,Math.max(...cells.map(v=>v.length))*4.4+3);
      if(this.y+height>bottom){this.page("Continued");header(true);}
      if(i%2===0){p.setFillColor(...pale);p.rect(M,this.y,W,height,"F");}
      let x=M;this.font(10,false);
      cells.forEach((v,j)=>{const c=columns[j];p.text(v,x+(c.align==="right"?c.width-2:2),this.y+5.5,{align:c.align??"left",lineHeightFactor:1.2});x+=c.width;});
      this.y+=height;
    });
    this.y+=5;
  }
  chart(title:string, labels:string[], series:Series[]) {
    const p=this.pdf;
    this.ensure(80);this.subheading(title);
    const n=labels.length;
    if(!n || series.every(s=>s.values.every(v=>v===0))) {this.paragraph("No recorded events in this scope.");return;}
    const max=Math.max(1,...series.flatMap(s=>s.values)), step=Math.max(1,Math.ceil(max/4)), cap=step*4;
    const x0=M+19,x1=196-3,top=this.y+5,h=52,base=top+h;
    for(let tick=0;tick<=4;tick++){
      const y=base-tick*h/4;p.setDrawColor(...line);p.line(x0,y,x1,y);
      this.font(7,false,muted);p.text(number(tick*step),x0-2,y+1,{align:"right"});
    }
    const x=(i:number)=>n===1?(x0+x1)/2:x0+i*(x1-x0)/(n-1);
    const y=(v:number)=>base-h*v/cap;
    for(const s of series){
      p.setDrawColor(...s.color);p.setFillColor(...s.color);p.setLineWidth(.55);
      s.values.forEach((v,i)=>{
        if(i>0)p.line(x(i-1),y(s.values[i-1]),x(i),y(v));
        if(n<=30||i===0||i===n-1||v===max)p.circle(x(i),y(v),.55,"F");
      });
    }
    p.setLineWidth(.2);
    const tickIndices=[...new Set([0,Math.floor((n-1)/3),Math.floor((n-1)*2/3),n-1])];
    this.font(7,false,muted);
    tickIndices.forEach((i,j)=>p.text(text(labels[i]),x(i),base+4,{align:j===0?"left":j===tickIndices.length-1?"right":"center"}));
    let legendX=M;series.forEach(s=>{p.setFillColor(...s.color);p.rect(legendX,base+8,3,3,"F");this.font(8,false,muted);p.text(s.label,legendX+4,base+10.5);legendX+=p.getTextWidth(s.label)+12;});
    this.y=base+16;
  }
  calendar() {
    const p=this.pdf,{calendar,selectedDay}=this.report;
    const bounds=calendarMonthBounds(calendar.month), dayMap=new Map(calendar.days.map(d=>[d.day,d]));
    const max=Math.max(0,...calendar.days.map(d=>d.entries));
    this.ensure(145);this.subheading("Attendance calendar | "+calendar.month);
    const width=W/7,cellH=15;
    ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].forEach((d,i)=>{this.font(8,true,muted);p.text(d,M+width*(i+.5),this.y+3,{align:"center"});});
    this.y+=5;
    for(let i=0;i<bounds.length;i++){
      const pos=bounds.leading+i, iso=calendar.month+"-"+String(i+1).padStart(2,"0");
      const d=dayMap.get(iso),level=d?attendanceIntensity(d.entries,max):0;
      const x=M+width*(pos%7),y=this.y+cellH*Math.floor(pos/7);
      p.setFillColor(...(d?colorScale[level]:[255,255,255] as RGB));
      p.setDrawColor(...(iso===selectedDay.day?blue:line));
      p.setLineWidth(iso === selectedDay.day ? .8 : .15);p.roundedRect(x+.7,y+.7,width-1.4,cellH-1.4,1,1,"FD");
      this.font(8,true,level>=3?[255,255,255]:navy);p.text(String(i+1),x+2.5,y+4.5);
      this.font(8,false,level>=3?[255,255,255]:muted);p.text(d?number(d.entries):"-",x+width-2.5,y+11.5,{align:"right"});
    }
    p.setLineWidth(.2);
    this.y+=Math.ceil((bounds.leading+bounds.length)/7)*cellH+5;
    this.paragraph("Cell value: recorded check-ins. Colour intensity is relative to this month; blank values are future dates.");
    this.table("Selected date | "+selectedDay.day,[{title:"Metric",width:125},{title:"Count",width:57,align:"right"}],[
      ["Check-ins",number(selectedDay.entries)],["Check-outs",number(selectedDay.exits)],["Unique visitors",number(selectedDay.uniques)],
    ]);
  }
  finish() {
    const p=this.pdf;
    for(let i=1;i<=p.getNumberOfPages();i++){
      p.setPage(i);p.setDrawColor(...line);p.line(M,282,196,282);
      this.font(8,false,muted);p.text("Generated "+formatReportInstant(this.report.generatedAt),M,288);
      p.text("Page "+i+" / "+p.getNumberOfPages(),196,288,{align:"right"});
    }
    return new Uint8Array(p.output("arraybuffer"));
  }
}

export function buildAnalyticsPdf(report:AnalyticsReport, logo?:Uint8Array):Uint8Array {
  const r=new ReportPdf(report,logo),a=report.analytics;
  const dailyLabels=a.daily.map(d=>d.day);
  r.page();r.heading("Executive summary");
  r.paragraph("Data collected: "+formatReportInstant(a.updatedAt)+". Previous period: "+report.previousPeriod.start+" to "+report.previousPeriod.end+".");
  r.table("Attendance indicators",[{title:"Metric",width:77},{title:"Value",width:32,align:"right"},{title:"Scope",width:73}],report.summary.map(m=>[m.label,number(m.value)+(m.value!==null&&m.unit?" "+m.unit:""),m.scope]));
  r.paragraph("N/A indicates no valid baseline or duration. Current open sessions are not a historical count.");
  r.page("Attendance trends");
  r.chart("Daily check-ins and check-outs",dailyLabels,[{label:"Check-ins",color:blue,values:a.daily.map(d=>d.entries)},{label:"Check-outs",color:teal,values:a.daily.map(d=>d.exits)}]);
  r.chart("Distinct visitors by day",dailyLabels,[{label:"Unique visitors",color:blue,values:a.daily.map(d=>d.uniques)}]);
  r.table("Visitor breakdown",[{title:"Role",width:122},{title:"Check-ins",width:60,align:"right"}],a.roles.map(d=>[d.role,number(d.entries)]));
  r.page("Activity patterns");
  r.chart("Hourly inflow and outflow (all 24 hours)",a.hourly.map(d=>d.label),[{label:"Check-ins",color:blue,values:a.hourly.map(d=>d.entries)},{label:"Check-outs",color:teal,values:a.hourly.map(d=>d.exits)}]);
  r.chart("Student and faculty check-ins by day",dailyLabels,[{label:"Student",color:blue,values:a.byRole.map(d=>d.Student)},{label:"Faculty",color:teal,values:a.byRole.map(d=>d.Faculty)},{label:"Unspecified",color:amber,values:a.byRole.map(d=>d.Unspecified)}]);
  r.table("Busiest dates",[{title:"Date",width:80},{title:"Check-ins",width:51,align:"right"},{title:"Unique visitors",width:51,align:"right"}],a.topDays.map(d=>[d.day,number(d.entries),number(d.uniques)]));
  r.page("Calendar and selected day");r.calendar();
  r.page("Operational insights");
  r.table("Most active student departments (top six)",[{title:"Student branch",width:135},{title:"Check-ins",width:47,align:"right"}],a.departments.map(d=>[d.name,number(d.visits)]));
  r.table("Visit outcomes",[{title:"Outcome",width:135},{title:"Visits",width:47,align:"right"}],report.outcomes.map(d=>[d.label,number(d.count)]));
  r.table("Attendance records to review",[{title:"Alert",width:77},{title:"Count",width:22,align:"right"},{title:"Scope / detail",width:83}],a.alerts.map(d=>[d.title,number(d.count),d.detail]));
  r.subheading("Interpretation notes");for(const note of report.notes)r.paragraph(note,8);
  return r.finish();
}
