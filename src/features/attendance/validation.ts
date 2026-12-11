export type VisitorRole = "Student" | "Faculty";
export type VisitorIdentity = { role: VisitorRole; code: string };
export function parseVisitorIdentity(input: unknown): VisitorIdentity | string {
  if (!input || typeof input !== "object") return "Please enter registration code and select role.";
  const value = input as Record<string, unknown>;
  const role = value.role;
  const code = typeof value.code === "string" ? value.code.trim() : "";
  if (role !== "Student" && role !== "Faculty") return "Invalid role selected.";
  const digits = role === "Student" ? 5 : 4;
  if (!new RegExp("^[0-9]{" + digits + "}$").test(code)) {
    return "Enter a valid " + digits + "-digit code for " + role + ".";
  }
  return { role, code };
}
