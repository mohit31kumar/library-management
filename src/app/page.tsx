import { FeatureCard } from "@/components/feature-card";
import { SiteHeader } from "@/components/site-header";

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="grid-backdrop pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-16 -z-10 size-[34rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[110px]" />
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-20 sm:px-8 sm:pt-28">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent">
            <span className="size-1.5 rounded-full bg-accent" /> Foundation in progress
          </span>
          <h1 className="mt-8 text-4xl font-semibold leading-tight tracking-tight text-white sm:text-6xl">
            A better way to manage <span className="text-accent">your library.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-muted sm:text-lg">
            We are rebuilding the existing attendance system with Next.js. The framework foundation is in place; existing entry, exit, dashboard, and maintenance workflows are not migrated yet.
          </p>
        </div>
        <section className="mt-16 grid gap-4 md:grid-cols-3" aria-label="Migration roadmap">
          <FeatureCard number="01" title="Student & faculty" description="Library check-in, check-out, and visitor status workflows will arrive in Phase 03." phase="Phase 03" />
          <FeatureCard number="02" title="Admin dashboard" description="Attendance history, occupancy analytics, and Excel imports and exports will arrive in Phase 04." phase="Phase 04" href="/admin" />
          <FeatureCard number="03" title="Developer tools" description="The legacy developer panel remains deferred. No terminal or file-management actions are exposed here." phase="Deferred" />
        </section>
        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-muted sm:flex-row">
          <span>Library Management · Next.js foundation</span>
          <span>Phase 01 only · Original Flask application preserved in repository</span>
        </div>
      </main>
    </div>
  );
}
