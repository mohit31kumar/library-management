"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Clock3, RefreshCw } from "lucide-react";
import { type OperatingHours, validHours } from "@/features/attendance/operating-hours";
import { control, panel, primary, secondary } from "./admin-ui";

type Job = {id:number;trigger_type:string;target_date:string;started_at:string;status:string;eligible_before:number;closed:number;eligible_remaining:number;review_needed:number};
type Settings = {today:string;current:OperatingHours;scheduled:OperatingHours|null;history:Job[]};
export function LibrarySettings() {
  const router = useRouter();
  const [settings,setSettings]=useState<Settings|null>(null);
  const [opening,setOpening]=useState("");
  const [closing,setClosing]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/admin/settings",{cache:"no-store",signal:controller.signal}).then(async response=>{
      if(response.status===401){router.push("/admin/login");return;}
      if(!response.ok)throw Error("Settings unavailable. Verify database migration.");
      const data:Settings=await response.json();if(controller.signal.aborted)return;
      setSettings(data);setOpening((data.scheduled??data.current).openingTime);setClosing((data.scheduled??data.current).closingTime);setError("");
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
    return ()=>controller.abort();
  },[router,refresh]);
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!validHours(opening,closing)||saving)return;
    setSaving(true);setError("");setNotice("");
    try {
      const response=await fetch("/api/admin/settings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({openingTime:opening,closingTime:closing})});
      if(response.status===401){router.push("/admin/login");return;}
      const data=await response.json();if(!response.ok)throw Error(data.error||"Unable to save.");
      setSettings(old=>old?{...old,...data}:old);setNotice("Schedule saved for "+data.scheduled.effectiveDate+". Today's hours are unchanged.");
    }catch(e){setError(e instanceof Error?e.message:"Unable to save.");}finally{setSaving(false);}
  }
  return <div className="grid gap-5">
    {error&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice&&<p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <section className={panel+" p-6"}>
      <div className="flex items-center gap-2"><Clock3 size={20} className="text-blue-700"/><h2 className="font-semibold">Operating hours</h2></div>
      {settings?<><div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="rounded-lg bg-slate-50 p-4"><div className="text-xs text-slate-500">Today · IST</div><div className="mt-1 text-xl font-semibold">{settings.current.openingTime}–{settings.current.closingTime}</div></div>
      <div className="rounded-lg bg-blue-50 p-4"><div className="text-xs text-blue-700">Scheduled hours</div><div className="mt-1 text-xl font-semibold">{settings.scheduled?settings.scheduled.openingTime+"–"+settings.scheduled.closingTime:"No changes"}</div>{settings.scheduled&&<p className="mt-1 text-xs text-slate-600">Effective {settings.scheduled.effectiveDate}</p>}</div></div>
      <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">Opening time<input type="time" required step="60" className={control} value={opening} onChange={e=>setOpening(e.target.value)}/></label>
        <label className="grid gap-2 text-sm font-medium">Closing time<input type="time" required step="60" className={control} value={closing} onChange={e=>setClosing(e.target.value)}/></label>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2"><p className="text-sm text-slate-600">Changes take effect tomorrow in IST. Opening must be earlier than closing.</p><button className={primary} disabled={saving||!validHours(opening,closing)}>{saving?"Saving…":"Save schedule"}</button></div>
      </form></>:<p className="mt-4 text-sm text-slate-600">Loading settings…</p>}
    </section>
    <section className={panel+" p-6"}>
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Cleanup job history</h2><button className={secondary} disabled={saving} onClick={()=>setRefresh(n=>n+1)}><RefreshCw size={16}/> Refresh</button></div>
      <p className="mt-1 text-sm text-slate-500">Automatic closing and startup recovery · latest 30 executions</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-600"><tr>{["Trigger","Started (IST)","Target day","Status","Eligible","Closed","Remaining","Review"].map(x=><th key={x} className="whitespace-nowrap px-3 py-2">{x}</th>)}</tr></thead><tbody>{settings?.history.map(job=><tr key={job.id} className="border-b border-slate-100"><td className="px-3 py-3 capitalize">{job.trigger_type}</td><td className="whitespace-nowrap px-3 py-3">{new Date(job.started_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</td><td className="px-3 py-3">{job.target_date}</td><td className="px-3 py-3 capitalize">{job.status}</td><td className="px-3 py-3">{job.eligible_before}</td><td className="px-3 py-3">{job.closed}</td><td className="px-3 py-3">{job.eligible_remaining}</td><td className="px-3 py-3">{job.review_needed}</td></tr>)}</tbody></table>{settings?.history.length===0&&<p className="py-5 text-center text-sm text-slate-500">No recorded cleanup jobs yet.</p>}</div>
    </section>
  </div>;
}
