export type OperatingHours = { effectiveDate: string; openingTime: string; closingTime: string };
export const BASELINE_HOURS: OperatingHours = { effectiveDate: "1000-01-01", openingTime: "07:00", closingTime: "23:00" };
export function validHours(opening: string, closing: string): boolean {
  const format = /^([01]\d|2[0-3]):[0-5]\d$/;
  return format.test(opening) && format.test(closing) && opening < closing;
}
export function shiftDay(day: string, offset: number): string {
  const time = new Date(day + "T00:00:00Z");
  time.setUTCDate(time.getUTCDate() + offset);
  return time.toISOString().slice(0, 10);
}
export function entryAllowedAt(time: string, hours: OperatingHours): boolean {
  return time >= hours.openingTime + ":00" && time < hours.closingTime + ":00";
}
export function applicableHours(history: readonly OperatingHours[], date: string): OperatingHours {
  const current = history.filter(h => h.effectiveDate <= date).reduce<OperatingHours | undefined>(
    (best, h) => !best || h.effectiveDate > best.effectiveDate ? h : best, undefined);
  if (!current || !validHours(current.openingTime, current.closingTime)) throw Error("Operating hours not configured.");
  return current;
}
