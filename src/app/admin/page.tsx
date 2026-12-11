import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Admin migration status" };

export default function AdminFoundationPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
        <span className="text-sm font-medium text-accent">Phase 04 · Planned</span>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight">Admin dashboard not migrated yet</h1>
        <p className="mt-6 leading-8 text-muted">
          This is a non-functional placeholder for the planned admin dashboard. No user records, analytics, imports, exports, or privileged actions are exposed from this route.
        </p>
        <Link href="/" className="mt-10 inline-flex rounded-xl border border-accent/40 px-5 py-3 text-sm font-semibold text-accent transition hover:bg-accent/10">Back to overview</Link>
      </main>
    </div>
  );
}
