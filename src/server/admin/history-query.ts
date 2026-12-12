import { isFacultyRegistration } from "@/features/attendance/validation";

export const historyRoles = ["All", "Student", "Faculty"] as const;
export type HistoryRole = typeof historyRoles[number];

/** A faculty search is always exact. All preserves role-less history only
 * for an exact registration, and never attributes it to a role. */
export function historyPredicate(code: string, role: HistoryRole) {
  const clauses: string[] = [];
  const args: string[] = [];
  if (role !== "Faculty") {
    clauses.push(/^[0-9]{5}$/.test(code)
      ? "(role = 'Student' AND RIGHT(full_reg_no, 5) = ?)"
      : "(role = 'Student' AND full_reg_no = ?)");
    args.push(code);
  }
  if (role !== "Student" && isFacultyRegistration(code)) {
    clauses.push("(role = 'Faculty' AND full_reg_no = ?)");
    args.push(code);
  }
  if (role === "All") {
    clauses.push("((role IS NULL OR role NOT IN ('Student','Faculty')) AND full_reg_no = ?)");
    args.push(code);
  }
  return { where: clauses.length ? "(" + clauses.join(" OR ") + ")" : "1 = 0", args };
}
