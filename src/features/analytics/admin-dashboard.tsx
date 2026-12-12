"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, BarChart3, BookOpen, CalendarDays, ChevronDown,
  ClipboardList, Database, Download, Home, LogOut, Menu, RefreshCw, Search, ShieldCheck, Users,
} from "lucide-react";
import type { DashboardAnalytics, RangeKey } from "./dashboard-model";
import { AnalyticsMetrics, AnalyticsPanels } from "./admin-analytics-panels";
import { AdminRecordsTools, type RecordsTab } from "./admin-records-tools";

type Section = "overview" | "analytics" | RecordsTab;
const menus: Array<{ id: Section; name: string; icon: typeof Home; description: string }> = [
  { id: "overview", name: "Overview", icon: Home, description: "Attendance summary" },
  { id: "analytics", name: "Analytics", icon: BarChart3, description: "Trends and insights" },
  { id: "visitors", name: "Live visitors", icon: Users, description: "Open sessions" },
  { id: "history", name: "Attendance history", icon: ClipboardList, description: "Visitor records" },
  { id: "data", name: "Imports & exports", icon: Database, description: "Excel operations" },
];
async function getReport(range: RangeKey, signal: AbortSignal): Promise<DashboardAnalytics> {
  const response = await fetch("/api/admin/dashboard?range="+range, { cache: "no-store", signal });
  if (response.status === 401) throw new Error("Session expired");
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(data.error || "Dashboard analytics are unavailable.");
  }
  return response.json() as Promise<DashboardAnalytics>;
}
const formatNumber = (n: number) => new Intl.NumberFormat("en-IN").format(n);
async function downloadAnalyticsPDF(report: DashboardAnalytics) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF("p", "mm", "a4");
  pdf.setTextColor(35, 54, 86);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("Library Management - Attendance Analytics", 14, 20);
  pdf.setFontSize(10); pdf.setFont("helvetica", "normal");
  pdf.text("Range: " + report.period.start + " to " + report.period.end + " (Asia/Kolkata)", 14, 29);
  pdf.text("Exported: " + new Date(report.updatedAt).toISOString(), 14, 35);
  pdf.setDrawColor(223, 232, 245); pdf.line(14, 40, 196, 40);
  const metrics = [
    ["Current open sessions", report.metrics.inside],
    ["Check-ins in range", report.metrics.entries],
    ["Distinct visitors", report.metrics.visitors],
    ["Recorded complete exits", report.metrics.completed],
    ["Open sessions from range", report.metrics.open],
    ["Average recorded stay (minutes)", report.metrics.avgStayMinutes ?? "Not available"],
  ];
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.text("Attendance summary", 14, 51);
  pdf.setFontSize(10);
  metrics.forEach(([key,value],i)=>{
    const y=61+i*9;
    pdf.setFont("helvetica","normal");pdf.text(String(key),16,y);
    pdf.setFont("helvetica","bold");pdf.text(typeof value==="number"?formatNumber(value):String(value),182,y,{align:"right"});
  });
  pdf.setFontSize(12);pdf.text("Daily check-ins and daily unique visitors",14,129);
  const data = report.daily;
  const limit = Math.min(35,data.length);
  const step = Math.max(1,Math.ceil(data.length/limit));
  const sampled=data.filter((_,i)=>i%step===0).slice(0,limit);
  const peak = Math.max(1,...sampled.map(v=>v.entries));
  const cellWidth=164/Math.max(1,sampled.length);
  sampled.forEach((v,i)=>{
    const height=v.entries/peak*51;
    pdf.setFillColor(60,129,245);
    pdf.rect(20+i*cellWidth,189-height,Math.max(1,cellWidth*.72),height,"F");
  });
  pdf.setFont("helvetica","normal");pdf.setFontSize(9);
  pdf.text(sampled[0]?.day||report.period.start,20,195);
  pdf.text(sampled[sampled.length-1]?.day||report.period.end,183,195,{align:"right"});
  pdf.setFontSize(12);pdf.setFont("helvetica","bold");pdf.text("Busiest dates",14,213);
  pdf.setFontSize(9);
  report.topDays.forEach((day,i)=>{
    const y=223+i*10;
    pdf.setFont("helvetica","normal");pdf.text(day.day,16,y);
    pdf.setFont("helvetica","bold");pdf.text(formatNumber(day.entries)+" check-ins",182,y,{align:"right"});
  });
  pdf.setFont("helvetica","normal");pdf.setFontSize(8);
  pdf.setTextColor(109,124,151);
  pdf.text("Note: The existing schema does not identify automatic exits or physical library capacity.",14,284);
  pdf.save("library-attendance-"+report.period.start+"-"+report.period.end+".pdf");
}
export function AdminDashboard() {
  const router=useRouter();
  const [section,setSection]=useState<Section>("overview");
  const [range,setRange]=useState<RangeKey>("30d");
  const [report,setReport]=useState<DashboardAnalytics|null>(null);
  const [loading,setLoading]=useState(true);
  const [refreshKey,setRefreshKey]=useState(0);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [search,setSearch]=useState("");
  const [historyQuery,setHistoryQuery]=useState("");
  const [exporting,setExporting]=useState(false);
  const [menuOpen,setMenuOpen]=useState(false);
  const [loggingOut,setLoggingOut]=useState(false);

  const refresh=useCallback(()=>setRefreshKey(v=>v+1),[]);
  useEffect(()=>{
    const controller=new AbortController();
    let mounted=true;
    async function load() {
      if(!report)setLoading(true);
      try{
        const result=await getReport(range,controller.signal);
        if(mounted){setReport(result);setError("");setLoading(false);}
      }catch(e){
        if(!mounted||controller.signal.aborted)return;
        const message=e instanceof Error?e.message:"Unable to retrieve dashboard.";
        if(message==="Session expired"){router.push("/admin/login");return;}
        setError(message);setLoading(false);
      }
    }
    void load();
    const timer=setInterval(()=>{void load();},30000);
    return()=>{mounted=false;controller.abort();clearInterval(timer);};
    // report intentionally not a dependency: polling must not reset every response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[range,refreshKey,router]);
  function navigate(next:Section) {
    setSection(next);setMenuOpen(false);setNotice("");setError("");
  }
  function searchHistory(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!search.trim())return;
    setHistoryQuery(search.trim());navigate("history");
  }
  async function logout() {
    if(loggingOut)return;
    setLoggingOut(true);
    try{await fetch("/api/admin/auth/logout",{method:"POST"});}
    finally{router.push("/admin/login");router.refresh();}
  }
  async function exportPDF() {
    if(!report||exporting)return;
    setError("");setNotice("");setExporting(true);
    try{await downloadAnalyticsPDF(report);setNotice("Analytics PDF exported using the selected date range.");}
    catch{setError("Unable to generate the PDF report.");}
    finally{setExporting(false);}
  }
  const isAnalytics=section==="overview"||section==="analytics";
  const heading=menus.find(item=>item.id===section)?.name||"Overview";
  return <div className="admin-console min-h-screen bg-[#f4f8ff] font-sans text-[#243754]">
    <div className="mx-auto flex min-h-screen max-w-[1920px]">
      {menuOpen&&<button type="button" className="fixed inset-0 z-30 bg-[#0a1a35]/35 lg:hidden" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
      <aside className={"fixed inset-y-0 left-0 z-40 flex w-[242px] shrink-0 flex-col border-r border-[#e4edf8] bg-white shadow-xl transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none "+(menuOpen?"translate-x-0":"-translate-x-full")}>
        <div className="flex items-center gap-3 border-b border-[#eef2f8] px-6 py-7">
          <span className="flex size-11 items-center justify-center rounded-xl bg-[#397ff5] text-white shadow-[0_7px_20px_#3b82f633]"><BookOpen size={25}/></span>
          <div><p className="text-sm font-extrabold tracking-tight text-[#17325e]">Library Management</p><p className="mt-1 text-xs text-[#899bb4]">Admin Panel</p></div>
        </div>
        <div className="px-4 py-6"><p className="px-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#a0aec2]">Workspace</p>
          <nav aria-label="Admin navigation" className="mt-3 space-y-1.5">{menus.map(item=><button type="button" key={item.id} aria-current={section===item.id?"page":undefined}
            onClick={()=>navigate(item.id)} className={"group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition "+(section===item.id?"bg-[#397ff5] text-white shadow-[0_5px_16px_#397ff53d]":"text-[#6b7e99] hover:bg-[#f1f7ff] hover:text-[#3174e9]")}>
            <item.icon size={18} strokeWidth={2}/><span>{item.name}</span></button>)}</nav>
        </div>
        <div className="mt-auto px-4 pb-6">
          <div className="mb-4 rounded-2xl bg-[linear-gradient(140deg,#edf6ff,#eefbfa)] p-4">
            <ShieldCheck size={20} className="text-[#398af1]"/>
            <p className="mt-3 text-xs font-semibold text-[#355178]">Attendance console</p>
            <p className="mt-1 text-[11px] leading-5 text-[#8395af]">Analytics are calculated from actual library records.</p>
          </div>
          <button type="button" onClick={()=>{void logout();}} disabled={loggingOut} className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#8291aa] hover:bg-[#fff0f0] hover:text-[#d15b62] disabled:opacity-50"><LogOut size={17}/>Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#e8eef8] bg-white/95 px-5 py-4 backdrop-blur-xl sm:px-7 xl:px-9">
          <div className="flex items-center gap-3">
            <button type="button" className="rounded-lg border border-[#e1e9f5] p-2 lg:hidden" aria-label="Open navigation" onClick={()=>setMenuOpen(true)}><Menu size={21}/></button>
            <span className="hidden rounded-xl bg-[#eaf3ff] p-2 text-[#367df3] sm:inline-flex"><BookOpen size={21}/></span>
            <div><p className="text-[11px] font-semibold text-[#9baac0]">Poornima University · Library</p><h1 className="text-lg font-extrabold tracking-tight text-[#193357] sm:text-xl">Library Admin Dashboard</h1></div>
          </div>
          <div className="flex flex-1 items-center justify-end gap-3">
            <form onSubmit={searchHistory} className="relative hidden w-full max-w-[360px] xl:block"><Search size={17} className="absolute left-3.5 top-3 text-[#90a0b7]"/><input value={search} onChange={e=>setSearch(e.target.value)} aria-label="Search registration code" placeholder="Search registration code…" className="w-full rounded-xl border border-[#dce6f5] bg-[#f9fbff] py-2.5 pl-10 pr-4 text-sm text-[#2a4164] outline-none focus:border-[#5793f4]"/></form>
            <span className="flex size-9 items-center justify-center rounded-full bg-[#346cce] font-semibold text-white">A</span>
            <span className="hidden text-xs font-semibold text-[#385074] sm:block">Admin</span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1590px] space-y-5 px-5 pb-10 pt-7 sm:px-7 xl:px-9">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div><p className="text-xs font-semibold text-[#5683c4]">Welcome back, Admin</p>
              <h2 className="mt-1 text-[26px] font-extrabold tracking-tight text-[#1e3152]">{section==="overview"?"Library Overview":heading}</h2>
              <p className="mt-1 text-sm text-[#90a0b9]">{isAnalytics?"Live occupancy, attendance and usage insights from recorded data.":"Manage library attendance and records securely."}</p>
            </div>
            {isAnalytics&&<div className="flex flex-wrap items-center gap-2">
              <label className="relative flex items-center gap-2 rounded-xl border border-[#dfe8f5] bg-white px-3 py-2.5 text-xs font-semibold text-[#607693] shadow-sm">
                <CalendarDays size={17} className="text-[#487ee0]"/><select value={range} onChange={e=>setRange(e.target.value as RangeKey)} aria-label="Analytics date range" className="cursor-pointer appearance-none bg-transparent pr-5 text-[#4f6482] outline-none">
                  <option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option>
                </select><ChevronDown size={14} className="pointer-events-none absolute right-2 text-[#9bacbe]"/>
              </label>
              <button type="button" onClick={refresh} disabled={loading} title="Refresh analytics" aria-label="Refresh analytics" className="rounded-xl border border-[#dfe8f5] bg-white p-2.5 text-[#4a83e9] shadow-sm disabled:opacity-50"><RefreshCw size={17} className={loading?"animate-spin":""}/></button>
              <button type="button" onClick={()=>{void exportPDF();}} disabled={!report||exporting} className="flex items-center gap-2 rounded-xl bg-[#3b82f6] px-4 py-3 text-xs font-semibold text-white shadow-sm hover:bg-[#2875e7] disabled:opacity-40"><Download size={16}/>{exporting?"Exporting…":"Analytics PDF"}</button>
            </div>}
          </div>
          <div className="flex items-center justify-between gap-2 overflow-x-auto rounded-2xl border border-[#e9eff8] bg-white p-1.5 shadow-[0_3px_20px_#3a73bb08]">
            <div className="flex min-w-max gap-1">{menus.map(item=><button type="button" key={item.id} onClick={()=>navigate(item.id)} className={"flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition "+(section===item.id?"bg-[#e9f3ff] text-[#347bf1]":"text-[#7f92af] hover:bg-[#f8fbff]")}><item.icon size={15}/>{item.name}</button>)}</div>
          </div>
          {error&&<div role="alert" className="rounded-xl border border-[#f1bcbc] bg-[#fff2f2] p-4 text-sm text-[#ba4d5c]">{error}</div>}
          {notice&&<div role="status" className="rounded-xl border border-[#bfe8dc] bg-[#eefbf8] p-4 text-sm text-[#328977]">{notice}</div>}
          {isAnalytics&&loading&&!report&&<div className="flex h-60 items-center justify-center rounded-[22px] border border-[#e2eaf7] bg-white text-sm text-[#899ab2]"><RefreshCw size={17} className="mr-2 animate-spin"/>Loading attendance analytics…</div>}
          {isAnalytics&&report&&<>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8294b1]"><span><Activity size={13} className="mr-1 inline text-[#2dbb9d]"/>Data period: {report.period.start} – {report.period.end} · IST</span><span>Last updated: {new Date(report.updatedAt).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata"})} IST · auto refresh 30s</span></div>
            <AnalyticsMetrics report={report}/>
            <AnalyticsPanels report={report}/>
          </>}
          {section==="visitors"&&<AdminRecordsTools view="visitors"/>}
          {section==="history"&&<AdminRecordsTools key={historyQuery} view="history" query={historyQuery}/>}
          {section==="data"&&<AdminRecordsTools view="data"/>}
          <footer className="border-t border-[#e4eaf5] pt-5 text-xs leading-6 text-[#a2b1c5]">Library Management · Admin · Statistics are derived from existing attendance logs. No synthetic figures are displayed.</footer>
        </main>
      </div>
    </div>
  </div>;
}
