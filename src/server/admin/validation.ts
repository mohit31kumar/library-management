import { z } from "zod";
import { isFacultyRegistration } from "@/features/attendance/validation";

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}, "Invalid date");
export const registrationSchema = z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9/-]+$/);
export const pageSchema = z.coerce.number().int().min(1).max(10_000).catch(1);
export const sizeSchema = z.coerce.number().int().min(1).max(100).catch(10);
export type ImportKind = "students" | "faculty";
export const importKinds = ["students", "faculty"] as const;
export const exportKinds = ["students", "faculty", "daily", "range"] as const;

export const importHeaders: Record<ImportKind, readonly string[]> = {
  students: ["full_reg_no", "name", "branch", "year"],
  faculty: ["full_reg_no", "name", "email"],
};
export type ImportedRow = { full_reg_no: string; name: string | null; branch?: string | null; year?: string | null; email?: string | null };
const noFormula = (value: string): boolean => !/^[\s]*[=+@-]/.test(value);
const asSafeText = (value: unknown, max: number, allowNull = true): string | null => {
  if (value === null || value === undefined || value === "") return allowNull ? null : "";
  if (typeof value !== "string") throw new Error("Invalid text");
  const cleaned = value.trim();
  if (cleaned.length > max || !noFormula(cleaned)) throw new Error("Invalid text");
  return cleaned || (allowNull ? null : "");
};
export function validateImportRecords(kind: ImportKind, rows: readonly Record<string, unknown>[]): ImportedRow[] {
  if (!rows.length || rows.length > 2_000) throw new Error("Import must contain 1–2000 data rows");
  const seen = new Set<string>();
  return rows.map((row, index) => {
    const registration = kind === "faculty"
      ? (typeof row.full_reg_no === "string" ? row.full_reg_no.trim() : "")
      : asSafeText(row.full_reg_no, 20, false);
    if (!registration) throw new Error("Missing registration at row " + (index + 2));
    if (kind === "faculty" && !isFacultyRegistration(registration)) {
      throw new Error("Faculty registration must be 4 or 5 digits with no leading zero at row " + (index + 2));
    }
    if (kind === "students" && !/^[A-Za-z0-9/-]+$/.test(registration)) {
      throw new Error("Invalid student registration at row " + (index + 2));
    }
    const key = kind + ":" + registration;
    if (seen.has(key)) throw new Error("Duplicate registration in uploaded file at row " + (index + 2));
    seen.add(key);
    const name = asSafeText(row.name, kind === "faculty" ? 250 : 100);
    if (kind === "faculty") {
      const email = asSafeText(row.email, 255);
      if (email && !/^[^\s@]+@poornima\.edu\.in$/i.test(email)) {
        throw new Error("Faculty email must use @poornima.edu.in at row " + (index + 2));
      }
      return { full_reg_no: registration, name, email };
    }
    return { full_reg_no: registration, name, branch: asSafeText(row.branch, 50), year: asSafeText(row.year, 20) };
  });
}
/** Do not allow user-controlled cell strings to be interpreted as formulas. */
export function spreadsheetSafe(value: unknown): string | number {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return value;
  const string = String(value);
  return /^[\s]*[=+@-]/.test(string) ? "'" + string : string;
}
export function rangeIsSafe(start: string, end: string): boolean {
  if (!dateSchema.safeParse(start).success || !dateSchema.safeParse(end).success || start > end) return false;
  return (Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) <= 366 * 86400000;
}
