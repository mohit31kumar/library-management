export type VisitorRole = "Student" | "Faculty";
export type VisitorIdentity = { role: VisitorRole; code: string };
/** Faculty IDs are canonical decimal strings because the legacy primary key is INT. */
export function isFacultyRegistration(code: string): boolean {
  return /^[1-9][0-9]{3,4}$/.test(code) && !/[^0-9]/.test(code);
}
export function parseVisitorIdentity(input: unknown): VisitorIdentity | string {
  if (!input || typeof input !== "object") return "Please enter registration code and select role.";
  const value = input as Record<string, unknown>;
  const role = value.role;
  const code = typeof value.code === "string" ? value.code.trim() : "";
  if (role !== "Student" && role !== "Faculty") return "Invalid role selected.";
  if (role === "Faculty" && !isFacultyRegistration(code)) {
    return "Enter your full 4- or 5-digit faculty registration number (no leading zero).";
  }
  if (role === "Student" && !/^[0-9]{5}$/.test(code)) {
    return "Enter a valid 5-digit code for Student.";
  }
  return { role, code };
}
