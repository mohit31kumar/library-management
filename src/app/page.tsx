import type { Metadata } from "next";
import { StudentPanel } from "@/features/attendance/student-panel";
import "@/features/attendance/student-frosted.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Poornima University Library" },
  description: "Library visitor entry and exit register",
};

/** The attendance feature owns the kiosk UI and interaction logic. */
export default function StudentPage() {
  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&display=swap" rel="stylesheet" />
      <link href="/student-legacy/style.css" rel="stylesheet" />
      <StudentPanel />
    </>
  );
}
