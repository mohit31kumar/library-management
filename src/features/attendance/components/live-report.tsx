import type { KioskStats } from "../kiosk-model";

export function LiveReport({ stats }: { stats: KioskStats }) {
  return <div className="summary-panel">
    <h2>Live Report</h2>
    <div className="summary-item"><span>Entries Today</span><span id="entries-today">{stats.total_entries_today}</span></div>
    <div className="summary-item"><span>Currently Inside</span><span id="currently-inside">{stats.currently_inside}</span></div>
    <div className="summary-item"><span>Peak Hour Today</span><span id="peak-hour">{stats.peak_hour_today}</span></div>
  </div>;
}
