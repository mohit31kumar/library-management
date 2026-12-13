import type { KioskStats, KioskVisitor } from "../kiosk-model";
import type { VisitorIdentity } from "../validation";

type VisitResult = { success: boolean; error?: string; message?: string };
export type KioskResponse<T> = { status: number; ok: boolean; data: T };

async function request<T>(path: string, signal: AbortSignal, payload?: object): Promise<KioskResponse<T>> {
  const response = await fetch(path, payload === undefined
    ? { cache: "no-store", signal }
    : { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(payload), signal });
  // Preserve HTTP status even if an expired/unavailable endpoint does not return JSON.
  const data = await response.json().catch(() => ({})) as T;
  return { status: response.status, ok: response.ok, data };
}

export const kioskApi = {
  session: (signal: AbortSignal) => request<VisitResult>("/api/auth/session", signal),
  login: (id: string, pass: string, signal: AbortSignal) => request<VisitResult>("/api/auth/login", signal, { id, pass }),
  logout: (signal: AbortSignal) => fetch("/api/auth/logout", { method: "POST", signal }),
  stats: (signal: AbortSignal) => request<KioskStats>("/api/attendance/stats", signal),
  inside: (signal: AbortSignal) => request<{ visitors: KioskVisitor[] }>("/api/attendance/inside", signal),
  status: (visitor: VisitorIdentity, signal: AbortSignal) => request<VisitResult>("/api/attendance/status", signal, visitor),
  check: (visitor: VisitorIdentity, signal: AbortSignal) => request<VisitResult>("/api/attendance/check", signal, visitor),
};
