import type { VisitorRole } from "./validation";

export type KioskStats = {
  total_entries_today: number;
  currently_inside: number;
  peak_hour_today: string;
};
export type KioskVisitor = { code: string; name: string };
export const initialStats: KioskStats = { total_entries_today: 0, currently_inside: 0, peak_hour_today: "N/A" };

export type KioskPhase = "idle" | "opening" | "roles" | "choosing" | "enrollment" | "closing";
export type KioskFlow = {
  phase: KioskPhase;
  content: "roles" | "enrollment" | null;
  role: VisitorRole;
  code: string;
  error: string;
};
export const initialFlow: KioskFlow = { phase: "idle", content: "roles", role: "Student", code: "", error: "" };
export const kioskTimings = { open: 400, choose: 200, close: 500, toast: 4000, refresh: 15000 } as const;

export type FlowAction =
  | { type: "open" | "show-roles" | "switch-role" | "show-enrollment" | "close" | "reset" }
  | { type: "choose-role"; role: VisitorRole }
  | { type: "input"; code: string }
  | { type: "error"; message: string };

export function kioskFlowReducer(state: KioskFlow, action: FlowAction): KioskFlow {
  switch (action.type) {
    case "open": return state.phase === "idle" ? { ...state, phase: "opening" } : state;
    case "show-roles": return state.phase === "opening" ? { ...state, phase: "roles", content: "roles" } : state;
    case "switch-role": return state.phase === "roles" ? { ...state, role: state.role === "Student" ? "Faculty" : "Student" } : state;
    case "choose-role": return state.phase === "roles" ? { ...state, phase: "choosing", role: action.role } : state;
    case "show-enrollment": return state.phase === "roles" || state.phase === "choosing"
      ? { ...state, phase: "enrollment", content: "enrollment", code: "", error: "" } : state;
    case "input": return state.phase === "enrollment" ? { ...state, code: action.code, error: "" } : state;
    case "error": return state.phase === "enrollment" ? { ...state, error: action.message } : state;
    case "close": return state.phase === "idle" || state.phase === "closing" ? state : { ...state, phase: "closing" };
    case "reset": return state.phase === "closing" ? { ...initialFlow, content: null } : state;
  }
}

export function formatKioskClock(now: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    clock: pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds()),
    date: now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
  };
}
