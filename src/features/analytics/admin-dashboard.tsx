"use client";

import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; entries: number };
type Report = {
  inside: number; todayEntries: number; uniqueVisitors: number; peakToday: string;
  charts: { peak: Point[]; daily: Point[]; weekly: Point[]; monthly: Point[] };
  updatedAt: string;
};
type Visitor = {
  full_reg_no: string; name: string | null; role: string | null; branch: string | null;
  year: string | null; entry_time: string | null;
};
type History = {
  id: number; full_reg_no: string; name: string | null; role: string | null;
  entry_date: string | null; entry_time: string | null; exit_time: string | null;
};
type Page<T> = { items: T[]; total: number; page: number; size: number };
type Section = "overview" | "visitors" | "history" | "data";
type ImportKind = "students" | "faculty";
type ExportKind = "students" | "faculty" | "daily" | "range";

const config = [
  { key: "peak", title: "Peak hours", subtitle: "Last seven days" },
  { key: "daily", title: "Daily entries", subtitle: "Recent seven entry dates" },
  { key: "weekly", title: "Weekly entries", subtitle: "Recent four weeks" },
  { key: "monthly", title: "Monthly entries", subtitle: "Recent twelve months" },
] as const;
const empty: Report = {
  inside: 0, todayEntries: 0, uniqueVisitors: 0, peakToday: "N/A",
  charts: { peak: [], daily: [], weekly: [], monthly: [] }, updatedAt: "",
};
function indiaToday(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}
async function requestJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (response.status === 401) {
    window.location.assign("/admin/login");
    throw new Error("Admin session expired. Please sign in again.");
  }
  if (!response.ok) {
    const responseBody = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(responseBody.error || "Unable to complete the request.");
  }
  return response.json() as Promise<T>;
}

function Pager({ current, total, setPage }: { current: number; total: number; setPage: (page: number) => void }) {
  const maxPage = Math.max(1, Math.ceil(total / 10));
  return <div className="flex items-center justify-between border-t border-slate-700/60 px-5 py-4 text-xs text-slate-400">
    <span>{total} records</span>
    <div className="flex items-center gap-3">
      <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)}
        className="rounded-lg border border-slate-700 px-3 py-2 disabled:opacity-30">Previous</button>
      <span>{current} / {maxPage}</span>
      <button type="button" disabled={current >= maxPage} onClick={() => setPage(current + 1)}
        className="rounded-lg border border-slate-700 px-3 py-2 disabled:opacity-30">Next</button>
    </div>
  </div>;
}
function ChartPanel({ title, subtitle, values }: { title: string; subtitle: string; values: Point[] }) {
  return <section className="min-w-0 rounded-2xl border border-slate-700/60 bg-[#121d2f] p-5">
    <h3 className="font-semibold text-white">{title}</h3>
    <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
    <div className="mt-6 h-56 w-full" role="img" aria-label={title + " bar chart"}>
      {!values.length ? <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-700 text-sm text-slate-500">No data available</div>
        : <ResponsiveContainer width="100%" height="100%">
          <BarChart data={values} margin={{ top: 10, right: 5, left: -15, bottom: 10 }}>
            <CartesianGrid stroke="#253349" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#8492aa", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={15} />
            <YAxis allowDecimals={false} tick={{ fill: "#8492aa", fontSize: 11 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ background: "#0c1423", border: "1px solid #36435a", borderRadius: 12, color: "#fff" }} />
            <Bar dataKey="entries" name="Visitors" fill="#65dcb2" radius={[5, 5, 0, 0]} maxBarSize={38} />
          </BarChart>
        </ResponsiveContainer>}
    </div>
  </section>;
}

function RecordsTable({ headings, rows, emptyMessage }: {
  headings: readonly string[]; rows: Array<{ key: string; cells: Array<string | number | null | undefined> }>; emptyMessage: string;
}) {
  return <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400">
        <tr>{headings.map((heading) => <th key={heading} className="whitespace-nowrap px-5 py-4">{heading}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row) => <tr key={row.key} className="border-t border-slate-700/60 text-slate-300">
          {row.cells.map((cell, index) => <td key={index} className="whitespace-nowrap px-5 py-4">{cell === null || cell === undefined || cell === "" ? "—" : cell}</td>)}
        </tr>)}
        {!rows.length && <tr><td colSpan={headings.length} className="px-5 py-12 text-center text-slate-500">{emptyMessage}</td></tr>}
      </tbody>
    </table>
  </div>;
}
const tabs: Array<{ id: Section; label: string }> = [
  { id: "overview", label: "Overview" }, { id: "visitors", label: "Active visitors" },
  { id: "history", label: "User history" }, { id: "data", label: "Imports & exports" },
];

export function AdminDashboard() {
  const [tab, setTab] = useState<Section>("overview");
  const [report, setReport] = useState<Report>(empty);
  const [visitors, setVisitors] = useState<Page<Visitor>>({ items: [], total: 0, page: 1, size: 10 });
  const [history, setHistory] = useState<Page<History>>({ items: [], total: 0, page: 1, size: 10 });
  const [activePage, setActivePage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyCode, setHistoryCode] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [date, setDate] = useState(indiaToday);
  const [start, setStart] = useState(indiaToday);
  const [end, setEnd] = useState(indiaToday);
  const [files, setFiles] = useState<{ students: File | null; faculty: File | null }>({ students: null, faculty: null });
  const [upload, setUpload] = useState<ImportKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setReport(await requestJSON<Report>("/api/admin/dashboard"));
  }, []);
  const loadVisitors = useCallback(async () => {
    setVisitors(await requestJSON<Page<Visitor>>("/api/admin/active?page=" + activePage + "&size=10"));
  }, [activePage]);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try { await Promise.all([loadReport(), loadVisitors()]); if (active) setError(""); }
      catch (err) { if (active) setError(err instanceof Error ? err.message : "Unable to load library data."); }
    }
    void refresh();
    const timer = setInterval(() => { void refresh(); }, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [loadReport, loadVisitors]);
  useEffect(() => {
    if (!historySearch) return;
    let active = true;
    void requestJSON<Page<History>>("/api/admin/history?reg=" + encodeURIComponent(historySearch) +
      "&page=" + historyPage + "&size=10")
      .then((result) => { if (active) setHistory(result); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "History unavailable."); });
    return () => { active = false; };
  }, [historySearch, historyPage]);

  async function download(kind: ExportKind) {
    const params = new URLSearchParams({ kind });
    if (kind === "daily") params.set("date", date);
    if (kind === "range") { params.set("start", start); params.set("end", end); }
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/export?" + params.toString(), { cache: "no-store" });
      if (response.status === 401) { window.location.assign("/admin/login"); return; }
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error || "Export failed.");
      }
      const name = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] || "library-report.xlsx";
      const blobUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = name;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      setNotice("Excel report downloaded.");
    } catch (err) { setError(err instanceof Error ? err.message : "Export failed."); }
    finally { setBusy(false); }
  }
  async function importWorkbook(kind: ImportKind) {
    const file = files[kind];
    if (!file) return;
    setUpload(kind); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.set("file", file);
      const result = await requestJSON<{ imported: number }>("/api/admin/import/" + kind, { method: "POST", body: form });
      setNotice("Successfully imported " + result.imported + " " + kind + " records.");
      setFiles((previous) => ({ ...previous, [kind]: null }));
    } catch (err) { setError(err instanceof Error ? err.message : "Import failed."); }
    finally { setUpload(null); }
  }
  async function exportPDF() {
    setBusy(true); setError(""); setNotice("");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF("p", "mm", "a4");
      config.forEach((chart, index) => {
        if (index !== 0) pdf.addPage();
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(18);
        pdf.text("Library Management - Analytics", 14, 20);
        pdf.setFontSize(14); pdf.text(chart.title, 14, 34);
        pdf.setFont("helvetica", "normal"); pdf.setFontSize(10);
        pdf.text(chart.subtitle, 14, 42);
        const values = report.charts[chart.key];
        const maximum = Math.max(1, ...values.map((row) => row.entries));
        values.slice(0, 20).forEach((point, i) => {
          const y = 52 + i * 10;
          pdf.text(point.label.slice(0, 24), 14, y);
          pdf.setFillColor(101, 220, 178);
          pdf.rect(66, y - 5, 111 * point.entries / maximum, 5, "F");
          pdf.text(String(point.entries), 184, y);
        });
        if (!values.length) pdf.text("No data available.", 14, 60);
      });
      pdf.save("library-analytics.pdf");
      setNotice("Analytics PDF downloaded.");
    } catch { setError("PDF export is unavailable."); }
    finally { setBusy(false); }
  }
  async function logout() {
    await fetch("/api/admin/auth/logout", { method: "POST" }).catch(() => null);
    window.location.assign("/admin/login");
  }
  const metrics = [
    { label: "Currently inside", value: report.inside.toLocaleString(), caption: "Live occupancy" },
    { label: "Today's entries", value: report.todayEntries.toLocaleString(), caption: "All check-ins today" },
    { label: "Unique visitors", value: report.uniqueVisitors.toLocaleString(), caption: "Distinct registrations" },
    { label: "Peak hour today", value: report.peakToday, caption: "Busiest entry hour" },
  ];

  return <div className="min-h-screen bg-[#080e1b] text-slate-100">
    <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col lg:flex-row">
      <aside className="border-b border-slate-800 bg-[#0c1423] p-6 lg:min-h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-400 font-extrabold text-slate-950">LM</div>
          <div><div className="font-semibold">Library Admin</div><div className="text-xs text-slate-500">Management Console</div></div>
        </div>
        <nav aria-label="Admin sections" className="mt-8 flex gap-2 overflow-x-auto lg:flex-col">
          {tabs.map((item) => <button type="button" key={item.id} onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className={"whitespace-nowrap rounded-xl px-4 py-3 text-left text-sm transition " +
              (tab === item.id ? "bg-emerald-400/15 font-semibold text-emerald-300" : "text-slate-400 hover:bg-white/5 hover:text-white")}>
            {item.label}
          </button>)}
        </nav>
        <div className="mt-8 hidden rounded-xl border border-slate-700 p-4 text-xs leading-6 text-slate-400 lg:block">
          <strong className="text-slate-200">Live refresh</strong>
          <p>Occupancy and analytics update every 30 seconds.</p>
        </div>
        <button type="button" onClick={() => { void logout(); }} className="mt-8 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-emerald-400 lg:w-full">Sign out</button>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10">
        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.22em] text-emerald-400">Poornima University</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Library overview</h1>
            <p className="mt-2 text-sm text-slate-400">Attendance, live activity and university records.</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="size-2 rounded-full bg-emerald-400" />
            {report.updatedAt ? "Updated " + new Date(report.updatedAt).toLocaleTimeString() : "Waiting for data"}
          </div>
        </header>
        {error && <div role="alert" className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
        {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{notice}</div>}
        {tab === "overview" && <>
          <section aria-label="Live metrics" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {metrics.map((metric) => <div key={metric.label} className="rounded-2xl border border-slate-700/60 bg-[#121d2f] p-6">
              <p className="text-sm text-slate-400">{metric.label}</p>
              <p className="mt-3 text-4xl font-semibold tracking-tight text-white">{metric.value}</p>
              <p className="mt-3 text-xs text-slate-500">{metric.caption}</p>
            </div>)}
          </section>
          <div className="mt-9 flex flex-wrap items-center justify-between gap-4">
            <div><h2 className="text-xl font-semibold">Attendance analytics</h2><p className="mt-1 text-sm text-slate-400">Visits by hour, day, week and month.</p></div>
            <button type="button" disabled={busy || !report.updatedAt} onClick={() => { void exportPDF(); }}
              className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-emerald-400 disabled:opacity-40">Export charts PDF</button>
          </div>
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {config.map((item) => <ChartPanel key={item.key} title={item.title} subtitle={item.subtitle} values={report.charts[item.key]} />)}
          </div>
        </>}
        {tab === "visitors" && <section className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#121d2f]">
          <div className="px-6 py-5"><h2 className="text-lg font-semibold">Active visitors</h2><p className="mt-1 text-xs text-slate-400">{visitors.total} currently inside</p></div>
          <RecordsTable headings={["Reg. no.", "Name", "Role", "Branch", "Year", "Entry time"]}
            rows={visitors.items.map((person, index) => ({ key: person.full_reg_no + ":" + index, cells: [person.full_reg_no, person.name, person.role, person.branch, person.year, person.entry_time] }))}
            emptyMessage="No visitors currently checked in" />
          <Pager current={activePage} total={visitors.total} setPage={setActivePage} />
        </section>}
        {tab === "history" && <section className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#121d2f]">
          <div className="px-6 py-5"><h2 className="text-lg font-semibold">Visitor history</h2><p className="mt-1 text-sm text-slate-400">Search student suffix, faculty code or full registration.</p>
            <form className="mt-5 flex flex-wrap gap-3" onSubmit={(event) => {
              event.preventDefault(); setError(""); setHistoryPage(1); setHistorySearch(historyCode.trim());
              setHistory({ items: [], total: 0, page: 1, size: 10 });
            }}>
              <input value={historyCode} required onChange={(event) => setHistoryCode(event.target.value)} placeholder="Registration code"
                className="min-w-[210px] flex-1 rounded-xl border border-slate-700 bg-[#0a1322] px-4 py-3 text-sm text-slate-100 outline-none focus:border-emerald-400" />
              <button type="submit" className="rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950">Search</button>
            </form>
          </div>
          <RecordsTable headings={["Registration", "Name", "Role", "Entry date", "Entry time", "Exit time"]}
            rows={history.items.map((item) => ({ key: String(item.id), cells: [item.full_reg_no, item.name, item.role, item.entry_date, item.entry_time, item.exit_time] }))}
            emptyMessage={historySearch ? "No matching attendance records" : "Enter a code to find attendance history"} />
          <Pager current={historyPage} total={history.total} setPage={setHistoryPage} />
        </section>}
        {tab === "data" && <>
          <div className="mb-6"><h2 className="text-xl font-semibold">Data management</h2><p className="mt-1 text-sm text-slate-400">Excel reports, directory exports and bulk imports.</p></div>
          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-700/60 bg-[#121d2f] p-6">
              <h3 className="text-lg font-semibold">Attendance exports</h3>
              <p className="mt-2 text-sm text-slate-400">Download daily or date-range log files.</p>
              <label className="mt-6 block text-sm text-slate-300">Daily report
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-2 block w-full rounded-xl border border-slate-700 bg-[#0a1322] px-4 py-3 text-white" />
              </label>
              <button type="button" disabled={busy} onClick={() => { void download("daily"); }} className="mt-3 w-full rounded-xl bg-emerald-400 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50">Export daily logs</button>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <label className="text-sm text-slate-300">Start date<input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-2 block w-full rounded-xl border border-slate-700 bg-[#0a1322] px-4 py-3 text-white" /></label>
                <label className="text-sm text-slate-300">End date<input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-2 block w-full rounded-xl border border-slate-700 bg-[#0a1322] px-4 py-3 text-white" /></label>
              </div>
              <button type="button" disabled={busy} onClick={() => { void download("range"); }} className="mt-3 w-full rounded-xl border border-slate-600 px-4 py-3 font-medium text-slate-100 disabled:opacity-50">Export date range</button>
            </section>
            <section className="rounded-2xl border border-slate-700/60 bg-[#121d2f] p-6">
              <h3 className="text-lg font-semibold">Directory exports</h3>
              <p className="mt-2 text-sm text-slate-400">Download student and faculty directories as spreadsheets.</p>
              <div className="mt-6 grid gap-3">
                <button type="button" disabled={busy} onClick={() => { void download("students"); }} className="rounded-xl border border-slate-600 px-4 py-3 text-left font-medium disabled:opacity-50">Export students (.xlsx)</button>
                <button type="button" disabled={busy} onClick={() => { void download("faculty"); }} className="rounded-xl border border-slate-600 px-4 py-3 text-left font-medium disabled:opacity-50">Export faculty (.xlsx)</button>
              </div>
            </section>
            {(["students", "faculty"] as const).map((kind) => <section key={kind} className="rounded-2xl border border-slate-700/60 bg-[#121d2f] p-6">
              <h3 className="text-lg font-semibold">Import {kind}</h3>
              <p className="mt-2 text-sm text-slate-400">Upload .xlsx (2 MB, up to 2,000 records). Existing matching registrations are updated.</p>
              <p className="mt-3 text-xs text-slate-500">Columns: {kind === "students" ? "full_reg_no, name, branch, year" : "full_reg_no, name, email"}</p>
              <input type="file" accept=".xlsx" aria-label={"Choose " + kind + " Excel file"}
                key={kind + (files[kind] ? "-chosen" : "-empty")}
                onChange={(event) => setFiles((prior) => ({ ...prior, [kind]: event.target.files?.[0] ?? null }))}
                className="mt-6 block w-full text-sm text-slate-400 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-400/10 file:px-4 file:py-2 file:font-semibold file:text-emerald-300" />
              <button type="button" disabled={upload !== null || !files[kind]} onClick={() => { void importWorkbook(kind); }}
                className="mt-5 w-full rounded-xl bg-emerald-400 px-4 py-3 font-semibold text-slate-950 disabled:opacity-40">
                {upload === kind ? "Importing..." : "Import " + kind}
              </button>
            </section>)}
          </div>
        </>}
        <footer className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-500">Library Management · Phase 04 · Next.js admin</footer>
      </main>
    </div>
  </div>;
}
