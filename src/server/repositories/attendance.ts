import "server-only";
import { and, count, eq, isNull } from "drizzle-orm";

import { getDatabase } from "../db/client";
import type { VisitorRole } from "@/features/attendance/validation";
import { faculty, logs, students } from "../db/schema";

/**
 * Read-only data access foundation. The Phase 03 attendance workflow must add
 * authentication, collision-safe registration lookup, transactions and locking.
 * These methods are not called by public routes in Phase 02.
 */
export async function findStudentByFullRegistration(fullRegNo: string) {
  const [student] = await getDatabase()
    .select()
    .from(students)
    .where(eq(students.fullRegNo, fullRegNo))
    .limit(1);
  return student ?? null;
}

export async function findFacultyByFullRegistration(fullRegNo: number) {
  const [person] = await getDatabase()
    .select()
    .from(faculty)
    .where(eq(faculty.fullRegNo, fullRegNo))
    .limit(1);
  return person ?? null;
}

export async function findOpenLog(fullRegNo: string, role: VisitorRole) {
  const [log] = await getDatabase()
    .select()
    .from(logs)
    .where(and(eq(logs.fullRegNo, fullRegNo), eq(logs.role, role), isNull(logs.exitDate)))
    .limit(1);
  return log ?? null;
}

export async function getOccupancyCount(): Promise<number> {
  const [result] = await getDatabase()
    .select({ value: count() })
    .from(logs)
    .where(isNull(logs.exitDate));
  return result?.value ?? 0;
}
