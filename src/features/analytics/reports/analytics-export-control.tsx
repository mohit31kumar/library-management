"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, FileText, X } from "lucide-react";
import type { DashboardAnalytics, RangeKey } from "../dashboard-model";
import type { ReportFormat } from "./report-model";
import { saveDownload, XLSX_MIME } from "./download-response";
import { primary, secondary } from "../admin-ui";

type Props={
  report:DashboardAnalytics|null;
  range:RangeKey;
  calendarDate:string|null;
  disabled:boolean;
  onExpired:()=>void;
  onError:(message:string)=>void;
  onNotice:(message:string)=>void;
};

export function AnalyticsExportControl({report,range,calendarDate,disabled,onExpired,onError,onNotice}:Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const pending=useRef<AbortController|null>(null);
  const [format,setFormat]=useState<ReportFormat>("pdf");
  const [calendarScope,setCalendarScope]=useState<"selected"|"today">("selected");
  const [busy,setBusy]=useState(false);
  const today=report?.period.end;
  const selected=calendarDate??today;
  const date=calendarScope==="today"?today:selected;
  useEffect(()=>()=>{pending.current?.abort();},[]);
  function open() {
    setCalendarScope("selected");onError("");onNotice("");dialog.current?.showModal();
  }
  async function download() {
    if(!report||!date||disabled||pending.current)return;
    const controller=new AbortController();
    pending.current=controller;setBusy(true);onNotice("");onError("");
    const params=new URLSearchParams({format,range,date});
    try {
      const response=await fetch("/api/admin/analytics-export?"+params,{cache:"no-store",signal:controller.signal});
      if(response.status===401){dialog.current?.close();onExpired();return;}
      await saveDownload(response,format==="pdf"?"application/pdf":XLSX_MIME,"library-analytics."+format);
      if(!controller.signal.aborted){
        dialog.current?.close();
        onNotice(format.toUpperCase()+" report generated for the selected period and calendar date. Download requested.");
      }
    }catch(e){
      if(!controller.signal.aborted){dialog.current?.close();onError(e instanceof Error?e.message:"Unable to generate analytics report.");}
    }finally{
      if(pending.current===controller)pending.current=null;
      if(!controller.signal.aborted)setBusy(false);
    }
  }
  const choices=[{value:"pdf" as const,name:"PDF report",detail:"Branded, printable analytics",icon:FileText},{value:"xlsx" as const,name:"Excel workbook",detail:"Nine sheets of filterable analytics",icon:FileSpreadsheet}];
  return <>
    <button type="button" disabled={disabled||busy||!report} className={primary} onClick={open}><Download size={16}/>{busy?"Exporting…":"Export report"}</button>
    <dialog ref={dialog} aria-labelledby="analytics-export-title" onCancel={event=>{if(busy)event.preventDefault();}}
      className="fixed inset-0 m-auto w-[min(440px,calc(100vw-24px))] rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/45">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
        <div><h2 id="analytics-export-title" className="text-lg font-semibold">Export analytics</h2><p className="mt-1 text-xs text-slate-600">Generate a fresh report from library attendance data.</p></div>
        <button type="button" aria-label="Close export dialog" onClick={()=>dialog.current?.close()} disabled={busy} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40"><X size={18}/></button>
      </div>
      <div className="space-y-4 p-5">
        <fieldset disabled={busy} className="space-y-2">
          <legend className="mb-2 text-xs font-semibold text-slate-600">File format</legend>
          {choices.map(({value,name,detail,icon:Icon})=><label key={value} className={"flex cursor-pointer items-center gap-3 rounded-lg border p-3 "+(format===value?"border-blue-600 bg-blue-50":"border-slate-200 hover:bg-slate-50")}>
            <Icon size={22} className={value==="pdf"?"text-red-600":"text-emerald-700"}/>
            <span className="flex-1"><span className="block text-sm font-semibold">{name}</span><span className="block text-xs text-slate-600">{detail}</span></span>
            <input type="radio" name="analytics-format" value={value} checked={format===value} onChange={()=>setFormat(value)} className="accent-blue-700"/>
          </label>)}
        </fieldset>
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <div><span className="block text-xs text-slate-600">Analytics period (IST)</span><strong>{report?.period.start} – {report?.period.end}</strong></div>
          <fieldset disabled={busy} className="space-y-2">
            <legend className="text-xs text-slate-600">Calendar month and selected day</legend>
            {selected&&selected!==today?<div className="space-y-2">
              <label className="flex items-center gap-2"><input type="radio" name="calendar-scope" checked={calendarScope==="selected"} onChange={()=>setCalendarScope("selected")} className="accent-blue-700"/>Selected date · {selected}</label>
              <label className="flex items-center gap-2"><input type="radio" name="calendar-scope" checked={calendarScope==="today"} onChange={()=>setCalendarScope("today")} className="accent-blue-700"/>Today · {today}</label>
            </div>:<strong>Today · {today}</strong>}
          </fieldset>
          <p className="text-xs leading-5 text-slate-600">Calendar details are independent of the analytics period.</p>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 p-4">
        <button type="button" className={secondary} disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button type="button" className={primary} disabled={busy||disabled||!report||!date} onClick={()=>{void download();}}><Download size={16}/>{busy?"Generating…":"Download "+format.toUpperCase()}</button>
      </div>
    </dialog>
  </>;
}
