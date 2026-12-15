import { getPeriod, validRange, type DashboardAnalytics, type RangeKey } from "../dashboard-model";
import { calendarPeriod, type AttendanceCalendar, type CalendarDay } from "../calendar-model";
import { indiaClock } from "@/features/attendance/time";

export type ReportFormat = "pdf" | "xlsx";
export type ReportSelection = { range: RangeKey; calendarDate: string };
export type ReportMetric = { label: string; value: number | null; unit?: string; scope: string };
export type ReportOutcome = { label: string; count: number };
export type AnalyticsReport = {
  selection: ReportSelection;
  generatedAt: string;
  analytics: DashboardAnalytics;
  calendar: AttendanceCalendar;
  selectedDay: CalendarDay;
  previousPeriod: { start: string; end: string };
  summary: ReportMetric[];
  outcomes: ReportOutcome[];
  notes: string[];
};

export const reportNotes = [
  "All reporting dates and clock times use Asia/Kolkata (IST).",
  "Check-ins and check-outs are counted by their own event dates. Distinct visitors are role-aware and are not summed across days.",
  "Completed, open and partial outcomes use visits that started in the selected range; they are not exit-event totals.",
  "Currently inside and unresolved prior-day visits are live, all-date counts. Today's events are for the current IST day.",
  "Calendar month and selected day are independent of the main reporting period; future days are excluded.",
  "Average recorded stay uses durations up to 24 hours, including assumed automatic checkout times; unknown historic checkout sources remain unknown.",
  "Department ranking uses student branch, top six only; the schema does not identify physical capacity.",
  "Alert counts may overlap. All-date alerts are identified separately from selected-range alerts.",
] as const;

export function parseReportSelection(params: URLSearchParams, now = new Date()): ReportSelection | null {
  const range = validRange(params.get("range"));
  if (!range) return null;
  const today = indiaClock(now).date;
  const calendarDate = params.get("date") ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(calendarDate) || calendarDate < "1000-01-01" || calendarDate > today) return null;
  const parsed = new Date(calendarDate + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== calendarDate) return null;
  if (!calendarPeriod(calendarDate.slice(0, 7), now)) return null;
  return { range, calendarDate };
}

export function buildAnalyticsReport(
  selection: ReportSelection, analytics: DashboardAnalytics, calendar: AttendanceCalendar, now = new Date(), generatedAt = now,
): AnalyticsReport {
  const selectedDay = calendar.days.find(day => day.day === selection.calendarDate);
  const period = getPeriod(selection.range, now);
  if (!selectedDay || analytics.range !== selection.range ||
      analytics.period.start !== period.start || analytics.period.end !== period.end ||
      calendar.month !== selection.calendarDate.slice(0,7) || calendar.today !== period.today) {
    throw new Error("Report data does not match selected dates.");
  }
  const m = analytics.metrics;
  const rangeScope = "Selected period";
  const cohortScope = "Visits started in period";
  const summary: ReportMetric[] = [
    {label:"Check-ins",value:m.entries,scope:rangeScope},
    {label:"Check-outs",value:analytics.daily.reduce((total,d)=>total+d.exits,0),scope:rangeScope},
    {label:"Distinct visitors",value:m.visitors,scope:rangeScope},
    {label:"Previous period check-ins",value:m.previousEntries,scope:"Previous period"},
    {label:"Entry growth",value:m.growthPercent,unit:"%",scope:"Compared with previous period"},
    {label:"Average recorded stay",value:m.avgStayMinutes,unit:"min",scope:cohortScope},
    {label:"Completed visits",value:m.completed,scope:cohortScope},
    {label:"Still open visits",value:m.open,scope:cohortScope},
    {label:"Currently inside",value:m.inside,scope:"Live · all dates"},
    {label:"Today's check-ins",value:m.entriesToday,scope:"Today (IST)"},
    {label:"Today's check-outs",value:m.exitsToday,scope:"Today (IST)"},
    {label:"Unresolved prior-day visits",value:m.staleOpen,scope:"Live · all dates"},
  ];
  const sources=m.checkoutSources??{manual:0,closing:0,startup:0,administrative:0,unknown:m.completed};
  const outcomes = [
    {label:"Manual checkout",count:sources.manual},
    {label:"Closing cleanup",count:sources.closing},
    {label:"Startup recovery",count:sources.startup},
    {label:"Administrative correction",count:sources.administrative},
    {label:"Unknown checkout source",count:sources.unknown},
    {label:"Still open (both exit fields absent)",count:m.open},
    {label:"Partial exit",count:Math.max(0,m.entries-m.completed-m.open)},
  ];
  return {
    selection, generatedAt: generatedAt.toISOString(), analytics, calendar, selectedDay,
    previousPeriod:{start:period.previousStart,end:period.previousEnd},
    summary,outcomes,notes:[...reportNotes],
  };
}
export function formatReportInstant(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"medium",hour12:false}).format(new Date(iso)) + " IST";
}
export function reportFilename(report: AnalyticsReport, format: ReportFormat) {
  return "library-analytics-" + report.analytics.period.start + "-to-" + report.analytics.period.end + "-calendar-" + report.selection.calendarDate + "." + format;
}
