"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  DoorOpen,
  ShieldAlert,
  TrendingUp,
  Users,
  Workflow,
} from "lucide-react";
import type { DashboardAnalytics } from "./dashboard-model";
import { panel } from "./admin-ui";
import { AttendanceCalendarPanel } from "./attendance-calendar";

type Props = { report: DashboardAnalytics };
const palette = ["#2563eb", "#0f766e", "#94a3b8"];
const fmt = (value: number) => new Intl.NumberFormat("en-IN").format(value);
const compact = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
const shortDate = (date: string) => date.slice(5).replace("-", "/");
const card = panel + " p-4 sm:p-5";
const tooltipStyle = {
  background: "#fff",
  color: "#17284b",
  border: "1px solid #dce5f4",
  borderRadius: 12,
};
const axisTick = { fontSize: 11, fill: "#64748b" };
function Heading({
  title,
  subtitle,
}: {
  icon: typeof Activity;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-5">
      <h3 className="text-base font-semibold tracking-tight text-slate-900">
        {title}
      </h3>
      <p className="mt-1 text-xs leading-5 text-slate-600">{subtitle}</p>
    </div>
  );
}
function EmptyChart() {
  return (
    <div className="flex h-full min-h-36 items-center justify-center rounded-xl border border-dashed border-[#dee7f4] bg-[#f8fbff] px-5 text-center text-sm text-slate-600">
      No attendance records for this period
    </div>
  );
}
function ChartTooltip(props: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: string | number;
}) {
  if (!props.active || !props.payload?.length) return null;
  return (
    <div className="rounded-xl border border-[#e1e8f3] bg-white p-3 text-xs shadow-sm">
      <p className="mb-2 font-semibold text-[#344665]">{props.label}</p>
      {props.payload.map((item, i) => (
        <p key={i} className="mt-1 text-[#64748b]">
          {item.name}:{" "}
          <strong className="text-[#24334e]">
            {fmt(Number(item.value ?? 0))}
          </strong>
        </p>
      ))}
    </div>
  );
}

type Mode = "overview" | "analytics";
export function AnalyticsMetrics({
  report,
  mode,
  onVisitors,
}: Props & { mode: Mode; onVisitors: () => void }) {
  const m = report.metrics;
  const stay =
    m.avgStayMinutes === null
      ? "—"
      : Math.floor(m.avgStayMinutes / 60) +
        "h " +
        String(m.avgStayMinutes % 60).padStart(2, "0") +
        "m";
  const growth =
    m.growthPercent === null
      ? "—"
      : (m.growthPercent > 0 ? "+" : "") + m.growthPercent + "%";
  const values =
    mode === "overview"
      ? [
          {
            title: "Currently inside",
            value: fmt(m.inside),
            note: "Open sessions · View visitors",
            icon: Users,
            action: onVisitors,
          },
          {
            title: "Today's check-ins",
            value: fmt(m.entriesToday),
            note: "Today · IST",
            icon: DoorOpen,
          },
          {
            title: "Today's exits",
            value: fmt(m.exitsToday),
            note: "Today · IST",
            icon: CheckCircle2,
          },
          {
            title: "Unique visitors",
            value: fmt(m.visitors),
            note: "Last " + report.period.days + " days",
            icon: Activity,
          },
        ]
      : [
          {
            title: "Total check-ins",
            value: fmt(m.entries),
            note: "Selected period",
            icon: DoorOpen,
          },
          {
            title: "Unique visitors",
            value: fmt(m.visitors),
            note: "Distinct IDs · selected period",
            icon: Users,
          },
          {
            title: "Average recorded stay",
            value: stay,
            note: "Valid completed visits",
            icon: Clock3,
          },
          {
            title: "Entry growth",
            value: growth,
            note: "vs. previous " + report.period.days + " days",
            icon: TrendingUp,
          },
        ];
  return (
    <section
      aria-label="Attendance metrics"
      className="grid gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4"
    >
      {values.map((metric) => {
        const contents = (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-600">
                {metric.title}
              </p>
              <metric.icon
                size={18}
                strokeWidth={1.8}
                className="shrink-0 text-slate-500"
              />
            </div>
            <p className="mt-3 text-[30px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">
              {metric.value}
            </p>
            <p
              className={
                "mt-2 text-xs " +
                ("action" in metric ? "text-blue-700" : "text-slate-600")
              }
            >
              {metric.note}
            </p>
          </>
        );
        return "action" in metric ? (
          <button
            type="button"
            key={metric.title}
            onClick={metric.action}
            className={panel + " p-4 text-left hover:border-blue-500"}
          >
            {contents}
          </button>
        ) : (
          <div key={metric.title} className={panel + " p-4"}>
            {contents}
          </div>
        );
      })}
    </section>
  );
}
function DailyTrend({ report }: Props) {
  return (
    <section className={card + " xl:col-span-8"}>
      <Heading
        icon={TrendingUp}
        title="Attendance trends"
        subtitle={
          "Daily check-ins and unique people · " + report.period.days + " days"
        }
      />
      <div className="h-[250px]">
        {!report.daily.some((d) => d.entries > 0) ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={report.daily}
              margin={{ top: 5, right: 8, bottom: 0, left: -20 }}
            >
              <defs>
                <linearGradient id="attArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.26} />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#edf2fb" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={shortDate}
                minTickGap={25}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={axisTick}
                allowDecimals={false}
                tickFormatter={compact}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                isAnimationActive={false}
                type="monotone"
                name="Check-ins"
                dataKey="entries"
                stroke="#2563eb"
                strokeWidth={2.8}
                fill="url(#attArea)"
                dot={false}
              />
              <Area
                isAnimationActive={false}
                type="monotone"
                name="Unique/day"
                dataKey="uniques"
                stroke="#0f766e"
                strokeWidth={2.2}
                fill="transparent"
                dot={false}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
function RoleTrend({ report }: Props) {
  return (
    <section className={card + " xl:col-span-6"}>
      <Heading
        icon={BarChart3}
        title="Student vs. faculty"
        subtitle="Daily recorded check-ins by role"
      />
      <div className="h-[250px]">
        {!report.byRole.some(
          (r) => r.Student + r.Faculty + r.Unspecified > 0,
        ) ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={report.byRole}
              margin={{ top: 5, right: 8, bottom: 0, left: -20 }}
            >
              <CartesianGrid stroke="#edf2fb" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={shortDate}
                minTickGap={25}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={axisTick}
                allowDecimals={false}
                tickFormatter={compact}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="Student"
                name="Student"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="Faculty"
                name="Faculty"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="Unspecified"
                name="Unspecified"
                stroke="#64748b"
                strokeWidth={2}
                dot={false}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
function RolePie({ report }: Props) {
  const total = report.roles.reduce((s, r) => s + r.entries, 0);
  return (
    <section className={card + " xl:col-span-4"}>
      <Heading
        icon={Users}
        title="Visitor breakdown"
        subtitle="Share of recorded check-ins"
      />
      <div className="relative h-[168px]">
        {total === 0 ? (
          <EmptyChart />
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={report.roles}
                  dataKey="entries"
                  nameKey="role"
                  innerRadius={50}
                  outerRadius={75}
                  cx="50%"
                  cy="50%"
                  stroke="none"
                >
                  {report.roles.map((r) => (
                    <Cell
                      key={r.role}
                      fill={
                        palette[
                          ["Student", "Faculty", "Unspecified"].indexOf(r.role)
                        ] || palette[2]
                      }
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => fmt(Number(v))}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <strong className="text-xl text-[#233a5e]">
                {compact(total)}
              </strong>
              <span className="text-[10px] text-slate-600">Check-ins</span>
            </div>
          </>
        )}
      </div>
      <div className="mt-3 space-y-2">
        {report.roles.map((r) => (
          <div key={r.role} className="flex justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-[#637491]">
              <span
                className="size-2.5 rounded-full"
                style={{
                  backgroundColor:
                    palette[
                      ["Student", "Faculty", "Unspecified"].indexOf(r.role)
                    ] || palette[2],
                }}
              />
              {r.role}
            </span>
            <strong className="text-[#243a5a]">
              {total ? Math.round((r.entries * 1000) / total) / 10 : 0}%
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function Hourly({ report }: Props) {
  return (
    <section className={card + " xl:col-span-6"}>
      <Heading
        icon={Activity}
        title="Hourly inflow vs. outflow"
        subtitle={
          "Recorded entries and exits by hour · " + report.period.days + " days"
        }
      />
      <div className="h-[250px]">
        {!report.hourly.some((r) => r.entries + r.exits > 0) ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={report.hourly}
              barGap={2}
              margin={{ top: 4, right: 8, left: -22, bottom: 0 }}
            >
              <CartesianGrid stroke="#edf2fb" vertical={false} />
              <XAxis
                dataKey="label"
                tick={axisTick}
                minTickGap={8}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={axisTick}
                allowDecimals={false}
                tickFormatter={compact}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                isAnimationActive={false}
                dataKey="entries"
                name="Check-ins"
                fill="#2563eb"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                isAnimationActive={false}
                dataKey="exits"
                name="Exits"
                fill="#0f766e"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
function Departments({ report }: Props) {
  const max = Math.max(0, ...report.departments.map((v) => v.visits));
  return (
    <section className={card + " xl:col-span-4"}>
      <Heading
        icon={BarChart3}
        title="Most active departments"
        subtitle="Student branch field · not library locations"
      />
      {!report.departments.length ? (
        <div className="h-48">
          <EmptyChart />
        </div>
      ) : (
        <div className="space-y-5 pt-1">
          {report.departments.map((v) => (
            <div key={v.name}>
              <div className="mb-2 flex justify-between gap-2 text-xs">
                <span
                  title={v.name}
                  className="max-w-[75%] truncate text-[#53647e]"
                >
                  {v.name}
                </span>
                <strong className="tabular-nums text-[#324766]">
                  {fmt(v.visits)}
                </strong>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#eef4fd]">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: (max ? (v.visits / max) * 100 : 0) + "%" }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
function Flow({ report }: Props) {
  const m = report.metrics,
    partial = Math.max(0, m.entries - m.completed - m.open),
    completion = m.entries
      ? Math.round((m.completed * 1000) / m.entries) / 10
      : null;
  const steps = [
    {
      label: "Total check-ins",
      count: m.entries,
      color: "bg-[#397ff7]",
      icon: DoorOpen,
    },
    {
      label: "Both exit fields recorded",
      count: m.completed,
      color: "bg-[#29c7b4]",
      icon: CheckCircle2,
    },
    { label: "Still open", count: m.open, color: "bg-[#f2b257]", icon: Clock3 },
    {
      label: "Partial/incomplete exit",
      count: partial,
      color: "bg-[#ef8790]",
      icon: AlertCircle,
    },
  ];
  return (
    <section className={card + " xl:col-span-4"}>
      <Heading
        icon={Workflow}
        title="Visit outcomes"
        subtitle="Outcome of visits checked in during this period"
      />
      <div className="space-y-3">
        {steps.map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-3 rounded-xl bg-[#f5f8fd] px-2"
          >
            <span className={"rounded-lg px-2 py-1 text-white " + s.color}>
              <s.icon size={15} />
            </span>
            <span className="flex-1 text-xs text-[#5b6e89]">{s.label}</span>
            <strong className="text-sm tabular-nums text-[#19365c]">
              {fmt(s.count)}
            </strong>
          </div>
        ))}
      </div>
      {m.checkoutSources && <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
        <div className="mb-2 font-semibold text-slate-800">Completed visits by checkout source</div>
        {([["Manual",m.checkoutSources.manual],["Closing cleanup",m.checkoutSources.closing],["Startup recovery",m.checkoutSources.startup],["Administrative correction",m.checkoutSources.administrative],["Unknown",m.checkoutSources.unknown]] as const).map(([name,count])=><div key={name} className="flex justify-between py-1"><span>{name}</span><strong className="tabular-nums">{fmt(count)}</strong></div>)}
      </div>}
    </section>
  );
}
function TopDays({ report }: Props) {
  return (
    <section className={card + " xl:col-span-4"}>
      <Heading
        icon={TrendingUp}
        title="Busiest days"
        subtitle={"Highest daily check-ins · " + report.period.days + " days"}
      />
      {!report.topDays.length ? (
        <div className="h-48">
          <EmptyChart />
        </div>
      ) : (
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#ebf0f7] text-slate-600">
            <tr>
              <th className="pb-3 font-medium">Rank</th>
              <th className="pb-3 font-medium">Date</th>
              <th className="pb-3 text-right font-medium">Check-ins</th>
            </tr>
          </thead>
          <tbody>
            {report.topDays.map((d, i) => (
              <tr
                key={d.day}
                className="border-b border-[#f0f3f8] last:border-0"
              >
                <td className="py-3">
                  <span
                    className={
                      "inline-flex size-6 items-center justify-center font-medium text-slate-600"
                    }
                  >
                    {i + 1}
                  </span>
                </td>
                <td className="py-3 font-medium text-[#455875]">{d.day}</td>
                <td className="py-3 text-right font-semibold text-[#1a365a]">
                  {fmt(d.entries)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
function Alerts({ report, detailed = false }: Props & { detailed?: boolean }) {
  const alerts = report.alerts.filter((a) => a.count > 0);
  return (
    <section
      className={card + (detailed ? " xl:col-span-4" : " xl:col-span-6")}
    >
      <Heading
        icon={ShieldAlert}
        title="Needs attention"
        subtitle="Attendance records to review"
      />
      {!alerts.length ? (
        <div className="flex items-center gap-3 rounded-xl bg-[#f0fcf8] p-5 text-sm text-[#14775f]">
          <CheckCircle2 size={19} />
          No matching issues detected.
        </div>
      ) : (
        <div className="space-y-2.5">
          {alerts.map((a) => (
            <div
              key={a.key}
              className="flex items-center gap-3 rounded-xl bg-[#fff7f6] px-4 py-3"
            >
              <AlertCircle size={17} className="shrink-0 text-[#dc7274]" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#4d586e]">
                  {a.title}
                </p>
                <p className="mt-1 text-[11px] text-slate-600">{a.detail}</p>
              </div>
              <span className="rounded-full bg-[#ffe4e2] px-3 py-1 text-xs font-semibold text-[#c44c52]">
                {fmt(a.count)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
function Recent({ report }: Props) {
  return (
    <section className={card + " xl:col-span-6"}>
      <Heading
        icon={Activity}
        title="Recent activity"
        subtitle="Latest check-ins and exits in this period"
      />
      {!report.recent.length ? (
        <div className="h-48">
          <EmptyChart />
        </div>
      ) : (
        <div className="max-h-[320px] divide-y divide-[#edf1f7] overflow-auto">
          {report.recent.map((e) => (
            <div key={e.kind + e.id} className="flex items-center gap-3 py-2.5">
              <span
                className={
                  "rounded-xl p-2 " +
                  (e.kind === "entry"
                    ? "bg-[#e3f8f2] text-[#0fae8e]"
                    : "bg-[#fcebef] text-[#e17787]")
                }
              >
                {e.kind === "entry" ? (
                  <ArrowDownRight size={17} />
                ) : (
                  <ArrowUpRight size={17} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#334665]">
                  {e.role || "Unspecified"} · {e.code}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {e.kind === "entry" ? "Check-in" : "Exit"} recorded
                </p>
              </div>
              <span className="text-right text-[10px] text-slate-600">
                {e.at}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
export function AnalyticsPanels({
  report,
  mode,
  calendarDate,
  onCalendarSelect,
}: Props & {
  mode: Mode;
  calendarDate: string | null;
  onCalendarSelect: (day: string | null) => void;
}) {
  return mode === "overview" ? (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <DailyTrend report={report} />
      <RolePie report={report} />
      <Recent report={report} />
      <Alerts report={report} />
    </div>
  ) : (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <DailyTrend report={report} />
      <RolePie report={report} />
      <Hourly report={report} />
      <RoleTrend report={report} />
      <AttendanceCalendarPanel
        today={report.period.end}
        selectedDate={calendarDate}
        onSelect={onCalendarSelect}
      />
      <Departments report={report} />
      <Flow report={report} />
      <TopDays report={report} />
      <Alerts report={report} detailed />
    </div>
  );
}
