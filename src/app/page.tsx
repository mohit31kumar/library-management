import type { Metadata } from "next";
import { StudentPortalController } from "@/features/attendance/student-portal-controller";
import { studentMarkup } from "@/features/attendance/student-markup";
import "@/features/attendance/student-frosted.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Poornima University Library" },
  description: "Library visitor entry and exit register",
};

/**
 * Preserve the existing HTML/CSS DOM structure, including class/id selectors.
 * Student markup is an audited static source string, never user supplied.
 */
export default function StudentPage() {
  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&display=swap" rel="stylesheet" />
      <link href="/student-legacy/style.css" rel="stylesheet" />
      <div className="legacy-student-root" style={{ height: "100%" }} dangerouslySetInnerHTML={{ __html: studentMarkup }} />
      <StudentPortalController />
    </>
  );
}
