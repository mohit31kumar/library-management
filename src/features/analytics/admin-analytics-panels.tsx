"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, AlertCircle, ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, CheckCircle2, Clock3, DoorOpen, ShieldAlert, TrendingUp, Users, Workflow } from "lucide-react";
import type { DashboardAnalytics } from "./dashboard-model";

type Props = { report: DashboardAnalytics };
const palette = ["#367cf5", "#2fc9bc", "#ac98f4"];
const fmt = (value: number) => new Intl.NumberFormat("en-IN").format(value);
const compact = (value: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value);
const shortDate = (date: string) => date.slice(5).replace("-", "/");
const card = "min-w-0 rounded-[22px] border border-[#e2eaf7] bg-white p-5 shadow-[0_6px_24px_rgba(30,80,155,.055)]";
const tooltipStyle = { background: "#fff", color: "#17284b", border: "1px solid #dce5f4", borderRadius: 12 };
const axisTick = { fontSize: 10, fill: "#97a4b8" };
function Heading({ icon: Icon, title, subtitle }: { icon: typeof Activity; title: string; subtitle: string }) {
  return <div className="mb-5 flex items-start gap-3"><span className="rounded-xl bg-[#eaf2ff] p-2 text-[#347bf4]"><Icon size={18}/></span><div className="min-w-0"><h3 className="text-[15px] font-semibold tracking-tight text-[#172b4a]">{title}</h3><p className="mt-1 text-xs text-[#8290a8]">{subtitle}</p></div></div>;
}
function EmptyChart() {
  return <div className="flex h-full min-h-36 items-center justify-center rounded-xl border border-dashed border-[#dee7f4] bg-[#f8fbff] px-5 text-center text-sm text-[#91a0b7]">No attendance records for this period</div>;
}
function ChartTooltip(props: { active?: boolean; payload?: Array<{ name?: string; value?: number }>; label?: string | number }) {
  if (!props.active || !props.payload?.length) return null;
  return <div className="rounded-xl border border-[#e1e8f3] bg-white p-3 text-xs shadow-lg">
    <p className="mb-2 font-semibold text-[#344665]">{props.label}</p>
    {props.payload.map((item,i) => <p key={i} className="mt-1 text-[#64748b]">{item.name}: <strong className="text-[#24334e]">{fmt(Number(item.value ?? 0))}</strong></p>)}
  </div>;
}

export function AnalyticsMetrics({ report }: Props) {
  const m=report.metrics;
  const stay=m.avgStayMinutes===null ? "—" : Math.floor(m.avgStayMinutes/60)+"h "+String(m.avgStayMinutes%60).padStart(2,"0")+"m";
  const values = [
    { title:"Currently inside", value:fmt(m.inside), note:"Open attendance sessions · live", icon:Users, tone:"blue" },
    { title:"Today's check-ins", value:fmt(m.entriesToday), note:"Recorded today · IST", icon:DoorOpen, tone:"mint" },
    { title:"Today's exits", value:fmt(m.exitsToday), note:"Recorded today · IST", icon:CheckCircle2, tone:"violet" },
    { title:"Unique visitors", value:fmt(m.visitors), note:"Distinct IDs · last "+report.period.days+" days", icon:Activity, tone:"blue" },
    { title:"Average recorded stay", value:stay, note:"Valid completed visits · selected period", icon:Clock3, tone:"mint" },
    { title:"Entry growth", value:m.growthPercent===null?"—":(m.growthPercent>0?"+":"")+m.growthPercent+"%", note:"vs. previous "+report.period.days+" days", icon:TrendingUp, tone:"violet" },
  ];
  return <section aria-label="Attendance metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
    {values.map((metric) => <div key={metric.title} className={"rounded-[20px] border p-4 shadow-[0_4px_20px_#2472c008] transition hover:-translate-y-0.5 hover:shadow-md "+(metric.tone==="mint"?"border-[#d8f1ee] bg-[linear-gradient(140deg,#f3fffc,#fff)]":metric.tone==="violet"?"border-[#e3e4fa] bg-[linear-gradient(140deg,#f5f5ff,#fff)]":"border-[#dae7fa] bg-[linear-gradient(140deg,#eff7ff,#fff)]")}>
      <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-[#50617c]">{metric.title}</p><span className={"rounded-xl p-2 "+(metric.tone==="mint"?"bg-[#d8f7ee] text-[#0eaf91]":metric.tone==="violet"?"bg-[#e7e8ff] text-[#7877eb]":"bg-[#deedff] text-[#347af4]")}><metric.icon size={17}/></span></div>
      <p className="mt-3 text-[27px] font-bold tracking-tight text-[#162b4f]">{metric.value}</p><p className="mt-1 text-[11px] leading-5 text-[#8090aa]">{metric.note}</p>
    </div>)}
  </section>;
}
function DailyTrend({report}:Props) {
  return <section className={card+" xl:col-span-5"}><Heading icon={TrendingUp} title="Attendance trends" subtitle={"Daily check-ins and unique people · "+report.period.days+" days"}/>
    <div className="h-[250px]">{!report.daily.some(d=>d.entries>0)?<EmptyChart/>:<ResponsiveContainer width="100%" height="100%">
      <AreaChart data={report.daily} margin={{top:5,right:8,bottom:0,left:-20}}>
        <defs><linearGradient id="attArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={.26}/><stop offset="100%" stopColor="#3b82f6" stopOpacity={.01}/></linearGradient></defs>
        <CartesianGrid stroke="#edf2fb" vertical={false}/><XAxis dataKey="day" tickFormatter={shortDate} minTickGap={25} tick={axisTick} tickLine={false} axisLine={false}/><YAxis tick={axisTick} allowDecimals={false} tickFormatter={compact} tickLine={false} axisLine={false}/><Tooltip content={<ChartTooltip/>}/>
        <Area type="monotone" name="Check-ins" dataKey="entries" stroke="#3b82f6" strokeWidth={2.8} fill="url(#attArea)" dot={false}/><Area type="monotone" name="Unique/day" dataKey="uniques" stroke="#2cc4b6" strokeWidth={2.2} fill="transparent" dot={false}/><Legend wrapperStyle={{fontSize:11}}/>
      </AreaChart></ResponsiveContainer>}</div>
  </section>;
}
function RoleTrend({report}:Props) {
  return <section className={card+" xl:col-span-4"}><Heading icon={BarChart3} title="Student vs. faculty" subtitle="Daily recorded check-ins by role"/>
    <div className="h-[250px]">{!report.byRole.some(r=>r.Student+r.Faculty+r.Unspecified>0)?<EmptyChart/>:<ResponsiveContainer width="100%" height="100%">
      <LineChart data={report.byRole} margin={{top:5,right:8,bottom:0,left:-20}}><CartesianGrid stroke="#edf2fb" vertical={false}/><XAxis dataKey="day" tickFormatter={shortDate} minTickGap={25} tick={axisTick} tickLine={false} axisLine={false}/><YAxis tick={axisTick} allowDecimals={false} tickFormatter={compact} tickLine={false} axisLine={false}/><Tooltip content={<ChartTooltip/>}/><Line type="monotone" dataKey="Student" name="Student" stroke="#3b82f6" strokeWidth={2.5} dot={false}/><Line type="monotone" dataKey="Faculty" name="Faculty" stroke="#2ac4b5" strokeWidth={2.5} dot={false}/><Legend wrapperStyle={{fontSize:11}}/></LineChart>
      </ResponsiveContainer>}</div>
  </section>;
}
function RolePie({report}:Props) {
  const total=report.roles.reduce((s,r)=>s+r.entries,0);
  return <section className={card+" xl:col-span-3"}><Heading icon={Users} title="Visitor role mix" subtitle="Share of recorded check-ins"/>
    <div className="relative h-[168px]">{total===0?<EmptyChart/>:<><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={report.roles} dataKey="entries" nameKey="role" innerRadius={50} outerRadius={75} cx="50%" cy="50%" stroke="none">{report.roles.map(r=><Cell key={r.role} fill={palette[["Student","Faculty","Unspecified"].indexOf(r.role)]||palette[2]}/>)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={v=>fmt(Number(v))}/></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><strong className="text-xl text-[#233a5e]">{compact(total)}</strong><span className="text-[10px] text-[#92a0b6]">Check-ins</span></div></>}</div>
    <div className="mt-3 space-y-2">{report.roles.map(r=><div key={r.role} className="flex justify-between gap-2 text-xs"><span className="flex items-center gap-2 text-[#637491]"><span className="size-2.5 rounded-full" style={{backgroundColor:palette[["Student","Faculty","Unspecified"].indexOf(r.role)]||palette[2]}}/>{r.role}</span><strong className="text-[#243a5a]">{total?Math.round(r.entries*1000/total)/10:0}%</strong></div>)}</div>
  </section>;
}
function Hourly({report}:Props) {
  return <section className={card+" xl:col-span-7"}><Heading icon={Activity} title="Hourly inflow vs. outflow" subtitle={"Recorded entries and exits by hour · "+report.period.days+" days"}/>
    <div className="h-[250px]">{!report.hourly.some(r=>r.entries+r.exits>0)?<EmptyChart/>:<ResponsiveContainer width="100%" height="100%"><BarChart data={report.hourly} barGap={2} margin={{top:4,right:8,left:-22,bottom:0}}><CartesianGrid stroke="#edf2fb" vertical={false}/><XAxis dataKey="label" tick={axisTick} minTickGap={8} axisLine={false} tickLine={false}/><YAxis tick={axisTick} allowDecimals={false} tickFormatter={compact} axisLine={false} tickLine={false}/><Tooltip content={<ChartTooltip/>}/><Legend wrapperStyle={{fontSize:11}}/><Bar dataKey="entries" name="Check-ins" fill="#3b82f6" radius={[4,4,0,0]}/><Bar dataKey="exits" name="Exits" fill="#2ac4b5" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer>}</div>
  </section>;
}
const hours=Array.from({length:14},(_,i)=>i+7),days=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function Heatmap({report}:Props) {
  const entries=new Map(report.heatmap.map(v=>[v.weekday+":"+v.hour,v.entries]));
  const max=Math.max(0,...report.heatmap.map(v=>v.entries));
  const color=(v:number)=>!max||!v?"#edf4fb":v/max>.77?"#2776f1":v/max>.53?"#48a3f8":v/max>.28?"#79ceee":"#c8f1ec";
  return <section className={card+" xl:col-span-5"}><Heading icon={CalendarDays} title="Attendance intensity" subtitle={"Weekday × hour check-ins · "+report.period.days+" days (IST)"}/>
    <div className="overflow-x-auto"><div className="min-w-[410px]"><div className="grid items-center gap-1" style={{gridTemplateColumns:"30px repeat(14,minmax(0,1fr))"}}>
      <span/>{hours.map(hour=><span key={hour} className="text-center text-[9px] text-[#9ba9be]">{hour>12?hour-12:hour}</span>)}
      {days.map((day,i)=><div key={day} className="contents"><span className="text-[10px] font-medium text-[#76849d]">{day}</span>{hours.map(hour=>{const count=entries.get(i+":"+hour)??0;return <div key={hour} title={day+" "+hour+":00 · "+fmt(count)+" check-ins"} className="h-6 rounded-[5px]" style={{backgroundColor:color(count)}}/>})}</div>)}
    </div></div></div><div className="mt-5 flex items-center justify-end gap-1.5 text-[10px] text-[#8899b0]"><span>Fewer</span>{["#edf4fb","#c8f1ec","#79ceee","#48a3f8","#2776f1"].map(color=><span key={color} className="size-3 rounded-[3px]" style={{backgroundColor:color}}/>)}<span>More</span></div><p className="mt-2 text-[10px] text-[#9ba9be]">Colors relative to the busiest weekday/hour.</p>
  </section>;
}
function Departments({report}:Props) {
  const max=Math.max(0,...report.departments.map(v=>v.visits));
  return <section className={card+" xl:col-span-4"}><Heading icon={BarChart3} title="Most active departments" subtitle="Student branch field · not library locations"/>{!report.departments.length?<div className="h-48"><EmptyChart/></div>:<div className="space-y-5 pt-1">{report.departments.map(v=><div key={v.name}><div className="mb-2 flex justify-between gap-2 text-xs"><span title={v.name} className="max-w-[75%] truncate text-[#53647e]">{v.name}</span><strong className="tabular-nums text-[#324766]">{fmt(v.visits)}</strong></div><div className="h-2.5 overflow-hidden rounded-full bg-[#eef4fd]"><div className="h-full rounded-full bg-[linear-gradient(90deg,#3b82f6,#45d3c5)]" style={{width:(max?v.visits/max*100:0)+"%"}}/></div></div>)}</div>}</section>;
}
function Flow({report}:Props) {
  const m=report.metrics,partial=Math.max(0,m.entries-m.completed-m.open),completion=m.entries?Math.round(m.completed*1000/m.entries)/10:null;
  const steps=[{label:"Total check-ins",count:m.entries,color:"bg-[#397ff7]",icon:DoorOpen},{label:"Both exit fields recorded",count:m.completed,color:"bg-[#29c7b4]",icon:CheckCircle2},{label:"Still open",count:m.open,color:"bg-[#f2b257]",icon:Clock3},{label:"Partial/incomplete exit",count:partial,color:"bg-[#ef8790]",icon:AlertCircle}];
  return <section className={card+" xl:col-span-4"}><Heading icon={Workflow} title="Entry-to-exit flow" subtitle="Outcome of visits checked in during this period"/><div className="space-y-3">{steps.map(s=><div key={s.label} className="flex items-center gap-3 rounded-xl bg-[#f5f8fd] p-3"><span className={"rounded-lg p-2 text-white "+s.color}><s.icon size={15}/></span><span className="flex-1 text-xs text-[#5b6e89]">{s.label}</span><strong className="text-sm tabular-nums text-[#19365c]">{fmt(s.count)}</strong></div>)}</div><p className="mt-4 text-[11px] leading-5 text-[#8292aa]">Both exit fields recorded: <strong>{completion===null?"No visits":completion+"%"}</strong>. Automatic and manual exits cannot be distinguished in the existing schema.</p></section>;
}
function TopDays({report}:Props) {
  return <section className={card+" xl:col-span-4"}><Heading icon={TrendingUp} title="Busiest days" subtitle={"Highest daily check-ins · "+report.period.days+" days"}/>{!report.topDays.length?<div className="h-48"><EmptyChart/></div>:<table className="w-full text-left text-xs"><thead className="border-b border-[#ebf0f7] text-[#93a2b7]"><tr><th className="pb-3 font-medium">Rank</th><th className="pb-3 font-medium">Date</th><th className="pb-3 text-right font-medium">Check-ins</th></tr></thead><tbody>{report.topDays.map((d,i)=><tr key={d.day} className="border-b border-[#f0f3f8] last:border-0"><td className="py-3"><span className={"inline-flex size-6 items-center justify-center rounded-full font-bold "+(i===0?"bg-[#fff0cb] text-[#af7a00]":"bg-[#edf4ff] text-[#57769e]")}>{i+1}</span></td><td className="py-3 font-medium text-[#455875]">{d.day}</td><td className="py-3 text-right font-semibold text-[#1a365a]">{fmt(d.entries)}</td></tr>)}</tbody></table>}</section>;
}
function Alerts({report}:Props) {
  const alerts=report.alerts.filter(a=>a.count>0);
  return <section className={card+" xl:col-span-6"}><Heading icon={ShieldAlert} title="Attendance data alerts" subtitle="Actual review candidates; counts are not predictions"/>{!alerts.length?<div className="flex items-center gap-3 rounded-xl bg-[#f0fcf8] p-5 text-sm text-[#14775f]"><CheckCircle2 size={19}/>No matching issues detected.</div>:<div className="space-y-2.5">{alerts.map(a=><div key={a.key} className="flex items-center gap-3 rounded-xl bg-[#fff7f6] px-4 py-3"><AlertCircle size={17} className="shrink-0 text-[#dc7274]"/><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#4d586e]">{a.title}</p><p className="mt-1 text-[11px] text-[#96a1b2]">{a.detail}</p></div><span className="rounded-full bg-[#ffe4e2] px-3 py-1 text-xs font-semibold text-[#c44c52]">{fmt(a.count)}</span></div>)}</div>}</section>;
}
function Recent({report}:Props) {
  return <section className={card+" xl:col-span-6"}><Heading icon={Activity} title="Recent attendance activity" subtitle="Latest check-ins and exits in this period"/>{!report.recent.length?<div className="h-48"><EmptyChart/></div>:<div className="max-h-[325px] divide-y divide-[#edf1f7] overflow-auto">{report.recent.map(e=><div key={e.kind+e.id} className="flex items-center gap-3 py-3"><span className={"rounded-xl p-2 "+(e.kind==="entry"?"bg-[#e3f8f2] text-[#0fae8e]":"bg-[#fcebef] text-[#e17787]")}>{e.kind==="entry"?<ArrowDownRight size={17}/>:<ArrowUpRight size={17}/>}</span><div className="min-w-0 flex-1"><p className="text-xs font-semibold text-[#334665]">{e.role||"Unspecified"} · {e.code}</p><p className="mt-0.5 text-[11px] text-[#9aa6b9]">{e.kind==="entry"?"Check-in":"Exit"} recorded</p></div><span className="text-right text-[10px] text-[#93a1b7]">{e.at}</span></div>)}</div>}</section>;
}
export function AnalyticsPanels({report}:Props) {
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-12"><DailyTrend report={report}/><RoleTrend report={report}/><RolePie report={report}/><Hourly report={report}/><Heatmap report={report}/><Departments report={report}/><Flow report={report}/><TopDays report={report}/><Alerts report={report}/><Recent report={report}/></div>;
}
