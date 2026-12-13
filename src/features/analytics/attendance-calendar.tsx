"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { panel, secondary } from "./admin-ui";
import {
  attendanceIntensity, calendarMonthBounds, earliestMonth, navigateCalendarMonth,
  type AttendanceCalendar,
} from "./calendar-model";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const colors = ["#f1f5f9", "#dbeafe", "#93c5fd", "#2563eb", "#1e40af"];
const number = new Intl.NumberFormat("en-IN");
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const date = (day: string) => new Date(day + "T00:00:00Z");

type Props = {
  today: string;
  selectedDate: string | null;
  onSelect: (day: string | null) => void;
};

export function AttendanceCalendarPanel({ today, selectedDate, onSelect }: Props) {
  const router = useRouter();
  const selected = selectedDate ?? today;
  const month = selected.slice(0, 7);
  const currentMonth = today.slice(0, 7);
  const [data, setData] = useState<AttendanceCalendar | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const matching = data?.month === month ? data : null;
  const bounds = calendarMonthBounds(month);
  const days = new Map(matching?.days.map(day => [day.day, day]));
  const max = Math.max(0, ...(matching?.days.map(day => day.entries) ?? []));
  const summary = days.get(selected);
  const monthLabel = monthFormat.format(date(bounds.start));
  const nav = secondary + " !p-2 shrink-0";

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let inFlight = false;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      try {
        const response = await fetch("/api/admin/attendance-calendar?month=" + encodeURIComponent(month), {
          cache: "no-store", signal: controller.signal,
        });
        if (response.status === 401) {
          if (active) router.push("/admin/login");
          return;
        }
        if (!response.ok) throw new Error("Unable to load attendance calendar.");
        const result = await response.json() as AttendanceCalendar;
        if (active) { setData(result); setError(""); }
      } catch {
        if (active && !controller.signal.aborted) setError("Unable to load attendance calendar.");
      } finally {
        inFlight = false;
      }
    }
    void load();
    const timer = setInterval(() => { void load(); }, 30_000);
    return () => { active = false; controller.abort(); clearInterval(timer); };
  }, [month, revision, router]);

  function goMonth(offset: -1 | 1) {
    const next = navigateCalendarMonth(month, offset, today);
    if (next === null) return;
    setError("");
    onSelect(next === today ? null : next);
  }
  function goToday() {
    setError("");
    onSelect(null);
    if (month === currentMonth && !matching) setRevision(value => value + 1);
  }

  return <section aria-label="Attendance calendar" className={panel + " p-4 sm:p-5 xl:col-span-8"}>
    <div className="mb-4">
      <h3 className="text-base font-semibold tracking-tight text-slate-900">Attendance calendar</h3>
      <p className="mt-1 text-xs leading-5 text-slate-600">Daily check-ins · Select a date for its summary · IST</p>
    </div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" className={nav} aria-label="Previous month" disabled={month <= earliestMonth} onClick={() => goMonth(-1)}><ChevronLeft size={18}/></button>
        <span aria-live="polite" className="min-w-[112px] text-center text-sm font-semibold text-slate-900 sm:min-w-[144px]">{monthLabel}</span>
        <button type="button" className={nav} aria-label="Next month" disabled={month >= currentMonth} onClick={() => goMonth(1)}><ChevronRight size={18}/></button>
      </div>
      <button type="button" className={secondary+" !px-3 !py-2 text-blue-700"} onClick={goToday}>Today</button>
    </div>
    {error && <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
      <span>{error}{matching ? " Showing last successful data." : ""}</span>
      <button type="button" onClick={() => setRevision(v => v+1)} className={secondary+" !py-1.5"}><RefreshCw size={14}/> Retry</button>
    </div>}
    {!matching && !error && <p role="status" className="mb-3 text-xs text-slate-600">Loading attendance…</p>}
    <div className="grid grid-cols-7 gap-1 sm:gap-1.5" aria-label={monthLabel}>
      {weekdays.map(day => <span key={day} className="pb-1 text-center text-[11px] font-medium text-slate-600 sm:text-xs">{day}</span>)}
      {Array.from({ length: bounds.leading }, (_, i) => <span key={"leading-"+i} aria-hidden="true" className="h-10 rounded-md bg-slate-50 sm:h-12"/>)}
      {Array.from({ length: bounds.length }, (_, i) => {
        const iso = month+"-"+String(i+1).padStart(2,"0");
        const record = days.get(iso);
        const future = iso > today;
        const level = record ? attendanceIntensity(record.entries, max) : 0;
        const active = iso === selected;
        const isToday = iso === today;
        const label = dayFormat.format(date(iso)) + (future ? " · Future date" : record ? " · "+number.format(record.entries)+" check-ins" : " · Data unavailable");
        return <button type="button" key={iso}
          aria-label={label} title={label} aria-pressed={active} aria-current={isToday?"date":undefined} disabled={future || !record}
          onClick={() => onSelect(isToday ? null : iso)}
          className={"relative flex h-10 min-w-0 items-center justify-center rounded-md border-0 p-0 text-sm font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800 sm:h-12 "+
            (future ? "cursor-not-allowed bg-slate-50 text-slate-400" : !record ? "bg-slate-100 text-slate-500" : level>=3 ? "text-white hover:brightness-90" : "text-slate-800 hover:brightness-95")+
            (active ? " outline-2 outline-offset-1 outline-blue-800" : "")}
          style={record && !future ? {backgroundColor:colors[level]} : undefined}>
          {i+1}{isToday && <span aria-hidden="true" className={"absolute bottom-1 size-1 rounded-full "+(level>=3?"bg-white":"bg-blue-800")}/>}
        </button>;
      })}
      {Array.from({ length: (7-(bounds.leading+bounds.length)%7)%7 }, (_, i) => <span key={"trailing-"+i} aria-hidden="true" className="h-10 rounded-md bg-slate-50 sm:h-12"/>)}
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <div className="flex items-center gap-1"><span className="mr-1">No visits</span>{colors.map(color => <span key={color} aria-hidden="true" className="size-3 rounded-sm" style={{backgroundColor:color}}/>)}<span className="ml-1">High</span></div>
      <span>Relative to this month</span>
    </div>
    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-4" aria-live="polite" aria-label="Selected day summary">
      <p className="mb-3 text-xs font-semibold text-slate-700">{selected === today ? "Today · " : ""}{dayFormat.format(date(selected))}</p>
      <div className="grid grid-cols-3 divide-x divide-slate-200">
        {[["Check-ins", summary?.entries], ["Check-outs", summary?.exits], ["Unique visitors", summary?.uniques]].map(([label, value]) =>
          <div key={String(label)} className="min-w-0 px-2 first:pl-0 last:pr-0 sm:px-4">
            <p className="text-xs text-slate-600">{label}</p>
            <p className="mt-1 break-words text-lg font-semibold tabular-nums text-blue-800 sm:text-2xl">{typeof value === "number" ? number.format(value) : "—"}</p>
          </div>)}
      </div>
      {summary && summary.entries === 0 && summary.exits === 0 && <p className="mt-3 text-xs text-slate-600">No recorded attendance on this date.</p>}
    </div>
  </section>;
}
