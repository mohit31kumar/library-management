"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { HistoryRole } from "@/server/admin/history-query";
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, FileSpreadsheet, Search, Users } from "lucide-react";

type Visitor = { full_reg_no: string; name: string | null; role: string | null; branch: string | null; year: string | null; entry_time: string | null };
type History = { id: number; full_reg_no: string; name: string | null; role: string | null; entry_date: string | null; entry_time: string | null; exit_date: string | null; exit_time: string | null };
type Page<T> = { items: T[]; total: number; page: number; size: number };
type Kind = "students" | "faculty";
export type RecordsTab = "visitors" | "history" | "data";
const shell = "rounded-[22px] border border-[#e2eaf7] bg-white shadow-[0_6px_24px_rgba(30,80,155,.055)]";
const control = "w-full rounded-xl border border-[#dfe8f7] bg-[#f8faff] px-4 py-3 text-sm text-[#223b60] outline-none transition focus:border-[#5393f5]";
const button = "rounded-xl bg-[#3b82f6] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#286ee4] disabled:cursor-not-allowed disabled:opacity-40";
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
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e7edf6] px-5 py-4 text-xs text-[#8494ad]"><span>{total} records · Page {page}/{last}</span>
    <div className="flex gap-2"><button type="button" disabled={page<=1} onClick={()=>setPage(page-1)} className="rounded-lg border border-[#dfe7f4] bg-white p-2 disabled:opacity-30" aria-label="Previous page"><ChevronLeft size={15}/></button><button type="button" disabled={page>=last} onClick={()=>setPage(page+1)} className="rounded-lg border border-[#dfe7f4] bg-white p-2 disabled:opacity-30" aria-label="Next page"><ChevronRight size={15}/></button></div>
  </div>;
}
function Table({columns,rows,empty}:{columns:string[];rows:Array<{key:string;values:(string|number|null|undefined)[]}>;empty:string}) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="bg-[#f6f9fe] text-xs uppercase tracking-wider text-[#91a0b6]">{columns.map(c=><th key={c} className="whitespace-nowrap px-5 py-4 font-semibold">{c}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.key} className="border-t border-[#edf2f8] hover:bg-[#fbfcff]">{r.values.map((v,i)=><td key={i} className="whitespace-nowrap px-5 py-4 text-[#405572]">{v===null||v===undefined||v===""?"—":v}</td>)}</tr>)}{rows.length===0&&<tr><td colSpan={columns.length} className="px-5 py-16 text-center text-sm text-[#8da0b8]">{empty}</td></tr>}</tbody></table></div>;
}

export function AdminRecordsTools({view,query}:{view:RecordsTab;query?:string}) {
  const router=useRouter();
  const [activePage,setActivePage]=useState(1);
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
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");


  const reloadVisitors=useCallback(async()=>{setActive(await apiJSON<Page<Visitor>>("/api/admin/active?page="+activePage+"&size=10"));},[activePage]);
  useEffect(()=>{
    if(view!=="visitors")return;
    let alive=true;
    const refresh=()=>{void reloadVisitors().catch(err=>{if(alive)setError(err instanceof Error?err.message:"Unable to load visitors.");});};
    refresh();
    const interval=setInterval(refresh,30000);
    return()=>{alive=false;clearInterval(interval);};
  },[view,reloadVisitors]);
  useEffect(()=>{
    if(view!=="history"||!historyQuery.code)return;
    let alive=true;
    void apiJSON<Page<History>>("/api/admin/history?reg="+encodeURIComponent(historyQuery.code)+"&role="+historyQuery.role+"&page="+historyPage+"&size=10")
      .then(result=>{if(alive){setHistory(result);setError("");}})
      .catch(err=>{if(alive)setError(err instanceof Error?err.message:"History unavailable.");});
    return()=>{alive=false;};
  },[view,historyQuery,historyPage]);

  async function download(kind:"students"|"faculty"|"daily"|"range"){
    const params=new URLSearchParams({kind});
    if(kind==="daily")params.set("date",date);
    if(kind==="range"){params.set("start",start);params.set("end",end);}
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/export?"+params.toString(),{cache:"no-store"});
      if(response.status===401){router.push("/admin/login");return;}
      if(!response.ok){const result=await response.json().catch(()=>({})) as {error?:string};throw new Error(result.error||"Export failed.");}
      const name=response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1]||"library-report.xlsx";
      const href=URL.createObjectURL(await response.blob());
      const a=document.createElement("a");a.href=href;a.download=name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(href),1000);setNotice("Excel file downloaded.");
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
    }catch(e){setError(e instanceof Error?e.message:"Import failed.");}
    finally{setUploading(null);}
  }
  const pageTitle=view==="visitors"?"Live visitors":view==="history"?"Visitor history":"Import & export";
  return <div className="space-y-5">
    <div><p className="text-xs font-semibold uppercase tracking-widest text-[#4988ea]">Library operations</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1b3355]">{pageTitle}</h2><p className="mt-1 text-sm text-[#8999b0]">{view==="visitors"?"People with open attendance records.":view==="history"?"Look up a student or faculty member's complete attendance history.":"Export reports or upload validated Excel directories."}</p></div>
    {error&&<div role="alert" className="rounded-xl border border-[#f3c3c3] bg-[#fff3f3] p-4 text-sm text-[#b74343]">{error}</div>}
    {notice&&<div role="status" className="rounded-xl border border-[#c6efde] bg-[#f1fcf6] p-4 text-sm text-[#2a8363]">{notice}</div>}
    {view==="visitors"&&<section className={shell+" overflow-hidden"}>
      <div className="flex items-center justify-between gap-3 p-5"><div><h3 className="font-semibold text-[#233b5c]">Currently inside</h3><p className="mt-1 text-xs text-[#8698b2]">Refreshes every 30 seconds.</p></div><span className="rounded-full bg-[#e7f2ff] px-3 py-2 text-xs font-semibold text-[#377df1]">{active.total} open</span></div>
      <Table columns={["Registration","Name","Role","Department","Year","Entry time"]} rows={active.items.map((v,i)=>({key:v.full_reg_no+":"+i,values:[v.full_reg_no,v.name,v.role,v.branch,v.year,v.entry_time]}))} empty="No active attendance sessions"/>
      <Pager page={activePage} setPage={setActivePage} total={active.total}/>
    </section>}
    {view==="history"&&<section className={shell+" overflow-hidden"}>
      <form className="flex flex-wrap gap-3 p-5" onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();setError("");setHistoryPage(1);setHistory({items:[],total:0,page:1,size:10});setHistoryQuery({code:historyInput.trim(),role:historyRole});}}>
        <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-3 text-[#92a2b8]" size={17}/><input className={control+" pl-10"} value={historyInput} onChange={e=>setHistoryInput(e.target.value)} required placeholder={historyRole==="Faculty"?"Full 4 or 5 digit faculty registration":"Student or faculty registration code"} aria-label="Registration code"/></div>
        <select className={control+" !w-auto"} aria-label="Visitor role" value={historyRole} onChange={e=>setHistoryRole(e.target.value as HistoryRole)}><option value="All">All roles</option><option value="Student">Student</option><option value="Faculty">Faculty</option></select>
        <button className={button} type="submit">Search history</button>
      </form>
      <Table columns={["Registration","Name","Role","Entry date","Entry time","Exit date","Exit time"]} rows={history.items.map(v=>({key:String(v.id),values:[v.full_reg_no,v.name,v.role,v.entry_date,v.entry_time,v.exit_date,v.exit_time]}))} empty={historyQuery.code?"No matching attendance records":"Enter a registration code to search"}/>
      <Pager page={historyPage} setPage={setHistoryPage} total={history.total}/>
    </section>}
    {view==="data"&&<div className="grid gap-5 xl:grid-cols-2">
      <section className={shell+" p-6"}><div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-[#e9f3ff] p-2 text-[#3d86f7]"><ArrowDownToLine size={19}/></span><div><h3 className="font-semibold text-[#2a3d5b]">Attendance exports</h3><p className="text-xs text-[#91a0b5]">Download logged check-ins and check-outs</p></div></div>
        <label className="text-xs font-medium text-[#62748c]">Daily report<input type="date" className={control+" mt-2"} value={date} onChange={e=>setDate(e.target.value)}/></label>
        <button className={button+" mt-3 w-full"} type="button" disabled={busy} onClick={()=>{void download("daily");}}>Download daily XLSX</button>
        <div className="mt-6 grid grid-cols-2 gap-3"><label className="text-xs font-medium text-[#62748c]">From<input type="date" className={control+" mt-2"} value={start} onChange={e=>setStart(e.target.value)}/></label><label className="text-xs font-medium text-[#62748c]">To<input type="date" className={control+" mt-2"} value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
        <button className="mt-3 w-full rounded-xl border border-[#d6e4f7] bg-[#f5f9ff] px-5 py-3 text-sm font-semibold text-[#397ff0] hover:bg-[#ecf4ff] disabled:opacity-50" disabled={busy} type="button" onClick={()=>{void download("range");}}>Download range XLSX</button>
      </section>
      <section className={shell+" p-6"}><div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-[#e3f9f5] p-2 text-[#21b29d]"><FileSpreadsheet size={19}/></span><div><h3 className="font-semibold text-[#2a3d5b]">Directory exports</h3><p className="text-xs text-[#91a0b5]">Download students or faculty records</p></div></div>
        <div className="space-y-3">{(["students","faculty"] as const).map(kind=><button type="button" key={kind} disabled={busy} onClick={()=>{void download(kind);}} className="flex w-full items-center justify-between rounded-xl border border-[#dfe7f5] px-5 py-4 text-left text-sm font-semibold text-[#405a7f] transition hover:border-[#8dbaf8] disabled:opacity-40"><span className="flex items-center gap-3"><Users size={17} className="text-[#5893ef]"/>Export {kind}</span><ArrowDownToLine size={16}/></button>)}</div>
      </section>
      {(["students","faculty"] as const).map(kind=><section key={kind} className={shell+" p-6"}>
        <div className="mb-4 flex items-center gap-3"><span className="rounded-xl bg-[#e8f4ff] p-2 text-[#4187f4]"><ArrowUpFromLine size={19}/></span><div><h3 className="font-semibold capitalize text-[#2a3d5b]">Import {kind}</h3><p className="text-xs text-[#91a0b5]">Transactional upsert · 2 MB / 2,000 rows maximum</p></div></div>
        <p className="mb-4 text-xs text-[#8191a9]">Exact Excel headers: {kind==="students"?"full_reg_no, name, branch, year":"full_reg_no, name, email"}</p>
        {kind==="faculty"&&<p className="mb-3 text-xs text-[#62748c]">Use the full 4- or 5-digit registration number, without leading zeros. Both lengths may be imported together.</p>}
        <input type="file" accept=".xlsx" aria-label={"Choose "+kind+" workbook"} key={kind+(files[kind]?"selected":"empty")} onChange={e=>setFiles(prev=>({...prev,[kind]:e.target.files?.[0]||null}))} className="block w-full text-xs text-[#8291a9] file:mr-4 file:rounded-lg file:border-0 file:bg-[#edf5ff] file:px-4 file:py-2 file:font-semibold file:text-[#3477ed]"/>
        <button className={button+" mt-5 w-full"} type="button" disabled={!files[kind]||uploading!==null} onClick={()=>{void importFile(kind);}}>{uploading===kind?"Importing…":"Import "+kind}</button>
      </section>)}
    </div>}
  </div>;
}
