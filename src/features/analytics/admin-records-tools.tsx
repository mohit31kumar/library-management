"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveDownload, XLSX_MIME } from "./reports/download-response";
import { panel, control, primary as button, secondary } from "./admin-ui";
import type { HistoryRole } from "@/server/admin/history-query";
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, FileSpreadsheet, Search, Users } from "lucide-react";

type Visitor = { full_reg_no: string; name: string | null; role: string | null; branch: string | null; year: string | null; entry_time: string | null };
type History = { id: number; full_reg_no: string; name: string | null; role: string | null; entry_date: string | null; entry_time: string | null; exit_date: string | null; exit_time: string | null; exit_source?:string };
type Page<T> = { items: T[]; total: number; page: number; size: number };
type Kind = "students" | "faculty";
export type RecordsTab = "visitors" | "history" | "data";
const shell = panel;
function todayIST():string {
  return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}
async function apiJSON<T>(url:string, init?:RequestInit):Promise<T> {
  const response=await fetch(url,{cache:"no-store",...init});
  if(response.status===401)throw new Error("Admin session expired. Sign in again.");
  if(!response.ok){const r=await response.json().catch(()=>({})) as {error?:string};throw new Error(r.error||"Unable to load records.");}
  return response.json() as Promise<T>;
}
function Pager({page,total,setPage}:{page:number;total:number;setPage:(v:number)=>void}) {
  const last=Math.max(1,Math.ceil(total/10));
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e7edf6] px-4 py-3 text-xs text-slate-600"><span>{total} records · Page {page}/{last}</span>
    <div className="flex gap-2"><button type="button" disabled={page<=1} onClick={()=>setPage(page-1)} className="rounded-lg border border-[#dfe7f4] bg-white p-2 disabled:opacity-30" aria-label="Previous page"><ChevronLeft size={15}/></button><button type="button" disabled={page>=last} onClick={()=>setPage(page+1)} className="rounded-lg border border-[#dfe7f4] bg-white p-2 disabled:opacity-30" aria-label="Next page"><ChevronRight size={15}/></button></div>
  </div>;
}
function Table({columns,rows,empty}:{columns:string[];rows:Array<{key:string;values:(string|number|null|undefined)[]}>;empty:string}) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="bg-slate-50 text-xs text-slate-600">{columns.map(c=><th key={c} className="whitespace-nowrap px-4 py-3 font-semibold">{c}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.key} className="border-t border-[#edf2f8] hover:bg-[#fbfcff]">{r.values.map((v,i)=><td key={i} className="whitespace-nowrap px-4 py-3 text-[#405572]">{v===null||v===undefined||v===""?"—":v}</td>)}</tr>)}{rows.length===0&&<tr><td colSpan={columns.length} className="px-5 py-16 text-center text-sm text-slate-600">{empty}</td></tr>}</tbody></table></div>;
}

export function AdminRecordsTools({view,query}:{view:RecordsTab;query?:string}) {
  const router=useRouter();
  const [activePage,setActivePage]=useState(1);
  const [activeLoading,setActiveLoading]=useState(true);
  const [historyLoading,setHistoryLoading]=useState(!!query);
  const [active,setActive]=useState<Page<Visitor>>({items:[],total:0,page:1,size:10});
  const [historyPage,setHistoryPage]=useState(1);
  const [historyInput,setHistoryInput]=useState(query||"");
  const [historyRole,setHistoryRole]=useState<HistoryRole>("All");
  const [historyQuery,setHistoryQuery]=useState<{code:string;role:HistoryRole}>({code:query||"",role:"All"});
  const [history,setHistory]=useState<Page<History>>({items:[],total:0,page:1,size:10});
  const [date,setDate]=useState(todayIST);
  const [start,setStart]=useState(todayIST);
  const [end,setEnd]=useState(todayIST);
  const [files,setFiles]=useState<{students:File|null;faculty:File|null}>({students:null,faculty:null});
  const [uploading,setUploading]=useState<Kind|null>(null);
  const [fileVersion,setFileVersion]=useState({students:0,faculty:0});
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");


  useEffect(()=>{
    if(view!=="visitors")return;
    const controller=new AbortController();
    let alive=true, inFlight=false;
    async function refresh(){
      if(inFlight)return;
      inFlight=true;
      try{
        const result=await apiJSON<Page<Visitor>>("/api/admin/active?page="+activePage+"&size=10",{signal:controller.signal});
        if(alive){setActive(result);setError("");}
      }catch(err){if(alive)setError(err instanceof Error?err.message:"Unable to load visitors.");}
      finally{inFlight=false;if(alive)setActiveLoading(false);}
    }
    void refresh();
    const interval=setInterval(refresh,30000);
    return()=>{alive=false;controller.abort();clearInterval(interval);};
  },[view,activePage]);
  useEffect(()=>{
    if(view!=="history"||!historyQuery.code)return;
    const controller=new AbortController();
    let alive=true;
    void apiJSON<Page<History>>("/api/admin/history?reg="+encodeURIComponent(historyQuery.code)+"&role="+historyQuery.role+"&page="+historyPage+"&size=10",{signal:controller.signal})
      .then(result=>{if(alive){setHistory(result);setError("");}})
      .catch(err=>{if(alive)setError(err instanceof Error?err.message:"History unavailable.");})
      .finally(()=>{if(alive)setHistoryLoading(false);});
    return()=>{alive=false;controller.abort();};
  },[view,historyQuery,historyPage]);

  const dayValid=!!date;
  const rangeValid=!!start&&!!end&&start<=end&&(Date.parse(end)-Date.parse(start))/86400000<=365;
  async function download(kind:"students"|"faculty"|"daily"|"range"){
    if(busy||(kind==="daily"&&!dayValid)||(kind==="range"&&!rangeValid))return;
    const params=new URLSearchParams({kind});
    if(kind==="daily")params.set("date",date);
    if(kind==="range"){params.set("start",start);params.set("end",end);}
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/export?"+params.toString(),{cache:"no-store"});
      if(response.status===401){router.push("/admin/login");return;}
      await saveDownload(response,XLSX_MIME,"library-report.xlsx");
      setNotice("Excel file generated. Download requested.");
    }catch(e){setError(e instanceof Error?e.message:"Export failed.");}
    finally{setBusy(false);}
  }
  async function importFile(kind:Kind){
    const file=files[kind];if(!file)return;
    setUploading(kind);setError("");setNotice("");
    try{
      const form=new FormData();form.set("file",file);
      const result=await apiJSON<{imported:number}>("/api/admin/import/"+kind,{method:"POST",body:form});
      setNotice("Imported "+result.imported+" "+kind+" records.");
      setFiles(previous=>({...previous,[kind]:null}));
      setFileVersion(previous=>({...previous,[kind]:previous[kind]+1}));
    }catch(e){setError(e instanceof Error?e.message:"Import failed.");}
    finally{setUploading(null);}
  }
  return <div className="space-y-5">
    {error&&<div role="alert" className="rounded-lg border border-[#f3c3c3] bg-[#fff3f3] p-4 text-sm text-[#b74343]">{error}</div>}
    {notice&&<div role="status" className="rounded-lg border border-[#c6efde] bg-[#f1fcf6] p-4 text-sm text-[#2a8363]">{notice}</div>}
    {view==="visitors"&&<section className={shell+" overflow-hidden"}>
      <div className="flex items-center justify-between gap-3 p-5"><div><h3 className="font-semibold text-[#233b5c]">Currently inside</h3><p className="mt-1 text-xs text-slate-600">Refreshes every 30 seconds.</p></div><span className="rounded-md bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800">{activeLoading?"Loading…":active.total+" open"}</span></div>
      <Table columns={["Registration","Name","Role","Department","Year","Entry time"]} rows={(activeLoading?[]:active.items).map((v,i)=>({key:v.full_reg_no+":"+i,values:[v.full_reg_no,v.name,v.role,v.branch,v.year,v.entry_time]}))} empty={activeLoading?"Loading open sessions…":error?"Unable to retrieve sessions":"No active attendance sessions"}/>
      <Pager page={activePage} setPage={v=>{setActiveLoading(true);setActivePage(v);}} total={active.total}/>
    </section>}
    {view==="history"&&<section className={shell+" overflow-hidden"}>
      <form className="flex flex-wrap gap-3 p-5" onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();setError("");setHistoryPage(1);setHistoryLoading(!!historyInput.trim());setHistory({items:[],total:0,page:1,size:10});setHistoryQuery({code:historyInput.trim(),role:historyRole});}}>
        <div className="relative min-w-[min(100%,220px)] flex-1"><Search className="absolute left-3 top-3 text-[#92a2b8]" size={17}/><input className={control+" pl-10"} value={historyInput} onChange={e=>setHistoryInput(e.target.value)} required placeholder={historyRole==="Faculty"?"Full 4 or 5 digit faculty registration":"Student or faculty registration code"} aria-label="Registration code"/></div>
        <select className={control+" !w-auto"} aria-label="Visitor role" value={historyRole} onChange={e=>setHistoryRole(e.target.value as HistoryRole)}><option value="All">All roles</option><option value="Student">Student</option><option value="Faculty">Faculty</option></select>
        <button className={button} type="submit">Search history</button>
      </form>
      <Table columns={["Registration","Name","Role","Entry date","Entry time","Exit date","Exit time","Checkout source"]} rows={(historyLoading?[]:history.items).map(v=>({key:String(v.id),values:[v.full_reg_no,v.name,v.role,v.entry_date,v.entry_time,v.exit_date,v.exit_time,v.exit_date?(v.exit_source??"unknown").replaceAll("_"," "):null]}))} empty={historyLoading?"Loading attendance records…":error?"Unable to retrieve records":historyQuery.code?"No matching attendance records":"Enter a registration code to search"}/>
      <Pager page={historyPage} setPage={v=>{setHistoryLoading(true);setHistoryPage(v);}} total={history.total}/>
    </section>}
    {view==="data"&&<div className="grid gap-5 xl:grid-cols-2">
      <section className={shell+" p-6"}><div className="mb-5 flex items-center gap-3"><span className="rounded-lg bg-[#e9f3ff] p-2 text-[#3d86f7]"><ArrowDownToLine size={19}/></span><div><h3 className="font-semibold text-[#2a3d5b]">Attendance exports</h3><p className="text-xs text-slate-600">Visits with an entry or recorded exit in the selected dates (IST)</p></div></div>
        <label className="text-xs font-medium text-[#62748c]">Daily report<input type="date" className={control+" mt-2"} value={date} onChange={e=>setDate(e.target.value)}/></label>
        <button className={button+" mt-3 w-full"} type="button" disabled={busy||!dayValid} onClick={()=>{void download("daily");}}>Download daily XLSX</button>
        <div className="mt-6 grid gap-3 min-[480px]:grid-cols-2"><label className="text-xs font-medium text-[#62748c]">From<input type="date" className={control+" mt-2"} value={start} onChange={e=>setStart(e.target.value)}/></label><label className="text-xs font-medium text-[#62748c]">To<input type="date" className={control+" mt-2"} value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
        <button className={secondary+" mt-3 w-full"} disabled={busy||!rangeValid} type="button" onClick={()=>{void download("range");}}>Download range XLSX</button>{!rangeValid&&<p role="alert" className="mt-2 text-xs text-red-700">Choose ordered dates spanning at most 366 calendar days.</p>}
      </section>
      <section className={shell+" p-6"}><div className="mb-5 flex items-center gap-3"><span className="rounded-lg bg-[#e3f9f5] p-2 text-[#21b29d]"><FileSpreadsheet size={19}/></span><div><h3 className="font-semibold text-[#2a3d5b]">Directory exports</h3><p className="text-xs text-slate-600">Download students or faculty records</p></div></div>
        <div className="space-y-3">{(["students","faculty"] as const).map(kind=><button type="button" key={kind} disabled={busy} onClick={()=>{void download(kind);}} className="flex w-full items-center justify-between rounded-lg border border-[#dfe7f5] px-4 py-3 text-left text-sm font-semibold text-[#405a7f] transition hover:border-[#8dbaf8] disabled:opacity-40"><span className="flex items-center gap-3"><Users size={17} className="text-[#5893ef]"/>Export {kind}</span><ArrowDownToLine size={16}/></button>)}</div>
      </section>
      {(["students","faculty"] as const).map(kind=><section key={kind} className={shell+" p-6"}>
        <div className="mb-4 flex items-center gap-3"><span className="rounded-lg bg-[#e8f4ff] p-2 text-[#4187f4]"><ArrowUpFromLine size={19}/></span><div><h3 className="font-semibold capitalize text-[#2a3d5b]">Import {kind}</h3><p className="text-xs text-slate-600">Transactional upsert · 2 MB / 2,000 rows maximum</p></div></div>
        <p className="mb-4 text-xs text-slate-600">Exact Excel headers: {kind==="students"?"full_reg_no, name, branch, year":"full_reg_no, name, email"}</p>
        {kind==="faculty"&&<p className="mb-3 text-xs text-[#62748c]">Use the full 4- or 5-digit registration number, without leading zeros. Both lengths may be imported together.</p>}
        <input type="file" accept=".xlsx" key={kind+fileVersion[kind]} disabled={uploading!==null} aria-label={"Choose "+kind+" workbook"}  onChange={e=>setFiles(prev=>({...prev,[kind]:e.target.files?.[0]||null}))} className="block w-full text-xs text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-[#edf5ff] file:px-4 file:py-2 file:font-semibold file:text-[#3477ed]"/>
        <button className={button+" mt-5 w-full"} type="button" disabled={!files[kind]||uploading!==null} onClick={()=>{void importFile(kind);}}>{uploading===kind?"Importing…":"Import "+kind}</button>
      </section>)}
    </div>}
  </div>;
}
