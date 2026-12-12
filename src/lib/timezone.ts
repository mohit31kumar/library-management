import { toZonedTime, format } from 'date-fns-tz';

const IST_TIMEZONE = 'Asia/Kolkata';

export function nowIST(): Date {
  return toZonedTime(new Date(), IST_TIMEZONE);
}

export function toIST(date: Date): Date {
  return toZonedTime(date, IST_TIMEZONE);
}

export function formatIST(date: Date, pattern: string): string {
  return format(date, pattern, { timeZone: IST_TIMEZONE });
}

export function getISTDateString(date: Date): string {
  return formatIST(date, 'yyyy-MM-dd');
}

export function getISTTimeString(date: Date): string {
  return formatIST(date, 'HH:mm:ss');
}

export function isLibraryOpen(): boolean {
  const now = nowIST();
  const hour = now.getHours();
  return hour >= 7 && hour < 20;
}

export function getAutoExitTime(): { hour: number; minute: number } {
  return { hour: 16, minute: 30 };
}