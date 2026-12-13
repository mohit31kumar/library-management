import type { VisitorRole } from "./validation";

export type KioskStats = {
  total_entries_today: number;
  currently_inside: number;
  peak_hour_today: string;
};
export type KioskVisitor = { code: string; name: string };
export const initialStats: KioskStats = { total_entries_today: 0, currently_inside: 0, peak_hour_today: "N/A" };

export type KioskPhase = "roles" | "choosing" | "enrollment";
export type KioskFlow = {
  phase: KioskPhase;
  role: VisitorRole;
  code: string;
  error: string;
};
export const initialFlow: KioskFlow = { phase: "roles", role: "Student", code: "", error: "" };
export const kioskTimings = { choose: 200, toast: 4000, refresh: 15000 } as const;

export type FlowAction =
  | { type: "switch-role" | "reset" }
  | { type: "choose-role"; role: VisitorRole }
  | { type: "show-enrollment"; from: "roles" | "choosing" }
  | { type: "input"; code: string }
  | { type: "error"; message: string };

export function kioskFlowReducer(state: KioskFlow, action: FlowAction): KioskFlow {
  switch (action.type) {
    case "switch-role": return state.phase === "roles" ? { ...state, role: state.role === "Student" ? "Faculty" : "Student" } : state;
    case "choose-role": return state.phase === "roles" ? { ...state, phase: "choosing", role: action.role } : state;
    case "show-enrollment": return state.phase === action.from ? { ...state, phase: "enrollment" } : state;
    case "input": return state.phase === "enrollment" ? { ...state, code: action.code, error: "" } : state;
    case "error": return state.phase === "enrollment" ? { ...state, error: action.message } : state;
    case "reset": return initialFlow;
  }
}

export function formatKioskClock(now: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    clock: pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds()),
    date: now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
  };
}
