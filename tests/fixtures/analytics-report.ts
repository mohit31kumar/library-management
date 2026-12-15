import { fillDailySeries, fillRoleSeries, getPeriod, mergeHours, type DashboardAnalytics, type RangeKey } from "../../src/features/analytics/dashboard-model";
import { fillCalendarDays } from "../../src/features/analytics/calendar-model";
import { buildAnalyticsReport } from "../../src/features/analytics/reports/report-model";

export const fixtureNow = new Date("2026-12-13T16:30:00Z");
export function reportFixture(range: RangeKey = "90d", empty = false) {
  const { start,end,days } = getPeriod(range,fixtureNow);
  const base = fillDailySeries(start,days,empty?[]:[{day:"2026-12-12",entries:999,uniques:800},{day:end,entries:1,uniques:1}],empty?[]:[{day:"2026-12-11",exits:1},{day:"2026-12-12",exits:994}]);
  const byRole = fillRoleSeries(base,empty?[]:[{day:"2026-12-12",role:"Student",entries:900},{day:"2026-12-12",role:"Faculty",entries:99},{day:end,role:"Student",entries:1}]);
  const analytics: DashboardAnalytics = {
    range,period:{start,end,days},updatedAt:fixtureNow.toISOString(),
    metrics:{inside:empty?0:4,entriesToday:empty?0:1,exitsToday:0,visitors:empty?0:801,entries:empty?0:1000,previousEntries:0,growthPercent:null,avgStayMinutes:empty?null:90,incomplete:empty?0:1,staleOpen:empty?0:1,completed:empty?0:994,open:empty?0:4},
    daily:base,byRole,roles:empty?[]:[{role:"Student",entries:901},{role:"Faculty",entries:99}],
    hourly:mergeHours(empty?[]:[{hour:22,entries:1000}],empty?[]:[{hour:6,entries:995}]),
    heatmap:[],departments:empty?[]:[{name:"Computer Science and Engineering",visits:900},{name:"=UNTRUSTED()",visits:1}],
    topDays:base.filter(d=>d.entries>0).sort((a,b)=>b.entries-a.entries).slice(0,5),
    alerts:[{key:"stale",title:"Open visits from previous days",count:empty?0:1,detail:"All dates."}],
    recent:[],
  };
  const calendar={month:"2026-11",today:end,days:fillCalendarDays("2026-11",end,empty?[]:[{day:"2026-11-30",entries:3,uniques:2}],empty?[]:[{day:"2026-11-30",exits:4}])};
  return buildAnalyticsReport({range,calendarDate:"2026-11-30"},analytics,calendar,fixtureNow);
}
