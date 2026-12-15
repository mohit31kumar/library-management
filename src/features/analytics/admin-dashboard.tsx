"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Database,
  Home,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import type { DashboardAnalytics, RangeKey } from "./dashboard-model";
import { AnalyticsMetrics, AnalyticsPanels } from "./admin-analytics-panels";
import { AdminRecordsTools, type RecordsTab } from "./admin-records-tools";
import { AnalyticsExportControl } from "./reports/analytics-export-control";
import { LibrarySettings } from "./library-settings";
import { panel, secondary } from "./admin-ui";

type Section = "overview" | "analytics" | "settings" | RecordsTab;
const menus: Array<{
  id: Section;
  name: string;
  icon: typeof Home;
  description: string;
}> = [
  {
    id: "overview",
    name: "Overview",
    icon: Home,
    description: "Attendance summary",
  },
  {
    id: "analytics",
    name: "Analytics",
    icon: BarChart3,
    description: "Trends and insights",
  },
  {
    id: "visitors",
    name: "Live visitors",
    icon: Users,
    description: "Open sessions",
  },
  {
    id: "history",
    name: "Attendance history",
    icon: ClipboardList,
    description: "Visitor records",
  },
  {
    id: "data",
    name: "Imports & exports",
    icon: Database,
    description: "Excel operations",
  },
  { id:"settings", name:"Settings", icon:Settings, description:"Operating hours and cleanup" },
];
async function getReport(
  range: RangeKey,
  signal: AbortSignal,
): Promise<DashboardAnalytics> {
  const response = await fetch("/api/admin/dashboard?range=" + range, {
    cache: "no-store",
    signal,
  });
  if (response.status === 401) throw new Error("Session expired");
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(data.error || "Dashboard analytics are unavailable.");
  }
  return response.json() as Promise<DashboardAnalytics>;
}
export function AdminDashboard() {
  const router = useRouter();
  const [section, setSection] = useState<Section>("overview");
  const [range, setRange] = useState<RangeKey>("30d");
  const [calendarDate, setCalendarDate] = useState<string | null>(null);
  const [report, setReport] = useState<DashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exportError, setExportError] = useState("");
  const [search, setSearch] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [historySearchKey, setHistorySearchKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const refresh = useCallback(() => setRefreshKey((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    let inFlight = false;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      if (!report) setLoading(true);
      setFetching(true);
      try {
        const result = await getReport(range, controller.signal);
        if (mounted) {
          setReport(result);
          setError("");
          setLoading(false);
        }
      } catch (e) {
        if (!mounted || controller.signal.aborted) return;
        const message =
          e instanceof Error ? e.message : "Unable to retrieve dashboard.";
        if (message === "Session expired") {
          router.push("/admin/login");
          return;
        }
        setError(message);
        setLoading(false);
      } finally {
        inFlight = false;
        if (mounted) setFetching(false);
      }
    }
    void load();
    const timer = setInterval(() => {
      void load();
    }, 30000);
    return () => {
      mounted = false;
      controller.abort();
      clearInterval(timer);
    };
    // report intentionally not a dependency: polling must not reset every response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, refreshKey, router]);
  function navigate(next: Section) {
    setSection(next);
    setMenuOpen(false);
    setNotice("");
    setExportError("");
  }
  function searchHistory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!search.trim()) return;
    setHistoryQuery(search.trim());
    setHistorySearchKey((v) => v + 1);
    navigate("history");
  }
  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  }
  const isAnalytics = section === "overview" || section === "analytics";
  const heading =
    section === "overview"
      ? "Overview"
      : menus.find((item) => item.id === section)?.name || "Overview";
  const currentReport = report?.range === range ? report : null;
  const descriptions: Record<Section, string> = {
    overview: "Monitor today's library activity and recent attendance.",
    analytics: "Explore attendance trends and usage patterns.",
    visitors: "People with open attendance sessions.",
    history: "Find attendance records by registration number and role.",
    data: "Manage Excel directories and attendance reports.",
    settings: "Configure library hours and monitor attendance cleanup.",
  };
  return (
    <div className="admin-console min-h-screen bg-[#f7f8fa] font-sans text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1920px]">
        {menuOpen && (
          <button
            type="button"
            className="fixed inset-0 z-30 border-0 bg-slate-950/40 lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          />
        )}
        <aside
          id="admin-navigation"
          className={
            "fixed inset-y-0 left-0 z-40 w-[232px] shrink-0 flex-col border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 " +
            (menuOpen ? "flex translate-x-0" : "hidden lg:flex")
          }
        >
          <div className="flex h-[76px] items-center gap-3 border-b border-slate-200 px-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
              <BookOpen size={21} />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight">
                Library Management
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Poornima University
              </p>
            </div>
            <button
              className="ml-auto border-0 bg-transparent p-1 text-slate-500 lg:hidden"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <nav aria-label="Admin navigation" className="space-y-1 px-3 py-5">
            {menus.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-current={section === item.id ? "page" : undefined}
                onClick={() => navigate(item.id)}
                className={
                  "flex w-full items-center gap-3 rounded-lg border-0 px-3 py-3 text-left text-sm font-medium transition " +
                  (section === item.id
                    ? "bg-blue-50 font-semibold text-blue-800"
                    : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900")
                }
              >
                <item.icon size={18} strokeWidth={1.8} />
                <span>{item.name}</span>
              </button>
            ))}
          </nav>
          <div className="mt-auto border-t border-slate-200 p-3">
            <div className="flex items-center gap-3 px-3 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                A
              </span>
              <div>
                <p className="text-sm font-semibold">Administrator</p>
                <p className="text-xs text-slate-500">Admin workspace</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void logout();
              }}
              disabled={loggingOut}
              className="flex w-full items-center gap-3 rounded-lg border-0 bg-transparent px-3 py-3 text-left text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
            >
              <LogOut size={17} /> {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex min-h-[76px] flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-7">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className={secondary + " lg:hidden"}
                aria-label="Open navigation"
                aria-expanded={menuOpen}
                aria-controls="admin-navigation"
                onClick={() => setMenuOpen(true)}
              >
                <Menu size={20} />
              </button>
              <span className="text-sm text-slate-500">
                Admin <span className="mx-2 text-slate-300">/</span>
                <span className="font-medium text-slate-900">{heading}</span>
              </span>
            </div>
            <form
              onSubmit={searchHistory}
              className="relative w-full sm:w-[280px]"
            >
              <button
                type="submit"
                aria-label="Search attendance history"
                className="absolute left-1.5 top-1.5 flex size-8 items-center justify-center rounded-md border-0 bg-transparent text-slate-500 hover:bg-slate-100"
              >
                <Search size={16} />
              </button>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search registration code"
                placeholder="Search registration"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </form>
          </header>
          <main className="mx-auto w-full max-w-[1500px] space-y-5 px-4 pb-10 pt-6 sm:px-7 xl:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">
                  {heading}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  {descriptions[section]}
                </p>
              </div>
              {isAnalytics && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className={secondary + " relative"}>
                    <CalendarDays size={16} />
                    <select
                      value={range}
                      onChange={(e) => {
                        setRange(e.target.value as RangeKey);
                        setError("");
                        setNotice("");
                        setExportError("");
                        setFetching(true);
                      }}
                      aria-label="Analytics date range"
                      className="cursor-pointer appearance-none border-0 bg-transparent pr-5 text-sm text-slate-700 outline-none"
                    >
                      <option value="7d">Last 7 days</option>
                      <option value="30d">Last 30 days</option>
                      <option value="90d">Last 90 days</option>
                    </select>
                    <ChevronDown
                      size={14}
                      className="pointer-events-none absolute right-3"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={refresh}
                    disabled={fetching}
                    title="Refresh analytics"
                    aria-label="Refresh analytics"
                    className={secondary}
                  >
                    <RefreshCw
                      size={17}
                      className={fetching ? "animate-spin" : ""}
                    />
                  </button>
                  <AnalyticsExportControl
                    report={currentReport}
                    range={range}
                    calendarDate={section === "analytics" ? calendarDate : null}
                    disabled={fetching || !!error}
                    onExpired={() => router.push("/admin/login")}
                    onError={setExportError}
                    onNotice={setNotice}
                  />
                </div>
              )}
            </div>
            {isAnalytics && error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                {error}
                {currentReport ? " Showing last successful data." : ""}
              </div>
            )}
            {exportError && isAnalytics && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                {exportError}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
              >
                {notice}
              </div>
            )}
            {isAnalytics && currentReport && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {currentReport.period.start} – {currentReport.period.end} ·
                    IST
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={
                        "size-2 rounded-full " +
                        (error
                          ? "bg-amber-500"
                          : fetching
                            ? "bg-slate-400"
                            : "bg-emerald-600")
                      }
                    />
                    {fetching
                      ? "Refreshing…"
                      : "Updated " +
                        new Date(currentReport.updatedAt).toLocaleTimeString(
                          "en-IN",
                          {
                            timeZone: "Asia/Kolkata",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        ) +
                        " IST"}{" "}
                    · 30s refresh
                  </span>
                </div>
                <AnalyticsMetrics
                  report={currentReport}
                  mode={section === "overview" ? "overview" : "analytics"}
                  onVisitors={() => navigate("visitors")}
                />
                <AnalyticsPanels
                  report={currentReport}
                  mode={section === "overview" ? "overview" : "analytics"}
                  calendarDate={calendarDate}
                  onCalendarSelect={setCalendarDate}
                />
                {section === "overview" && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      className={secondary}
                      onClick={() => navigate("analytics")}
                    >
                      View detailed analytics <ArrowRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
            {isAnalytics &&
              !currentReport &&
              !error &&
              (fetching || loading) && (
                <div
                  role="status"
                  className={
                    panel +
                    " flex h-60 items-center justify-center gap-2 text-sm text-slate-600"
                  }
                >
                  <RefreshCw size={17} className="animate-spin" />
                  Loading attendance analytics…
                </div>
              )}
            {section === "visitors" && <AdminRecordsTools view="visitors" />}
            {section === "history" && (
              <AdminRecordsTools
                key={historySearchKey}
                view="history"
                query={historyQuery}
              />
            )}
            {section === "data" && <AdminRecordsTools view="data" />}
            {section === "settings" && <LibrarySettings />}
          </main>
        </div>
      </div>
    </div>
  );
}
