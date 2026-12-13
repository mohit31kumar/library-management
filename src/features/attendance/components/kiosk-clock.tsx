import { useEffect, useState } from "react";
import { formatKioskClock } from "../kiosk-model";

export function KioskClock() {
  // Keep the server HTML deterministic; initialize from the kiosk's local clock after mount.
  const [time, setTime] = useState({ clock: "", date: "" });
  useEffect(() => {
    const update = () => setTime(formatKioskClock(new Date()));
    const initial = setTimeout(update, 0);
    const interval = setInterval(update, 1000);
    return () => { clearTimeout(initial); clearInterval(interval); };
  }, []);
  return <div id="date-time-container">
    <div id="digital-clock">{time.clock}</div>
    <div id="digital-date">{time.date}</div>
  </div>;
}
