import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="relative z-10 border-b border-white/10 bg-background/80">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight" aria-label="Library Management home">
          <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl border border-accent/35 bg-accent/10 text-accent">LM</span>
          <span className="text-sm sm:text-base">Library Management</span>
        </Link>
        <span className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-muted">Next.js migration · Phase 01</span>
      </div>
    </header>
  );
}
