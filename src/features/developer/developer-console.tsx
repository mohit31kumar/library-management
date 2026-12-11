"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileExplorer } from "./file-explorer";
import { TerminalConsole } from "./terminal-console";

type View = "files" | "terminal";

export function DeveloperConsole({ terminalConfigured }: { terminalConfigured: boolean }) {
  const [view, setView] = useState<View>("files");
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/developer/auth/logout", { method: "POST" });
    } finally {
      router.replace("/developer/login");
      router.refresh();
    }
  }
  const menu = [
    { id: "files" as const, icon: "▤", label: "File manager", info: "Workspace files" },
    { id: "terminal" as const, icon: "❯_", label: "Terminal", info: "Local command console" },
  ];

  return <div className="min-h-screen bg-[#08101c] text-slate-100">
    <div className="mx-auto flex min-h-screen max-w-[1640px] flex-col lg:flex-row">
      <aside className="border-b border-[#253449] bg-[#0b1524] px-5 py-5 lg:flex lg:w-[268px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r lg:px-5 lg:py-8">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl border border-cyan-300/30 bg-cyan-300/10 font-mono text-lg font-extrabold text-cyan-300">$_</div>
          <div><h1 className="text-sm font-bold tracking-wide text-white">Library DevTools</h1><p className="mt-0.5 text-[11px] text-slate-500">Developer Workspace</p></div>
        </div>
        <p className="mt-7 hidden px-3 text-[10px] font-bold uppercase tracking-[.23em] text-slate-600 lg:block">Workspace</p>
        <nav aria-label="Developer tools" className="mt-5 flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
          {menu.map((item) => <button type="button" key={item.id} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined}
            className={"flex min-w-[142px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition lg:w-full " +
            (view === item.id ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-200" : "border-transparent text-slate-400 hover:bg-white/[.04] hover:text-white")}>
            <span className="w-5 shrink-0 text-center font-mono text-base">{item.icon}</span>
            <span className="min-w-0"><span className="block font-semibold">{item.label}</span><span className="hidden text-[11px] opacity-70 lg:block">{item.info}</span></span>
          </button>)}
        </nav>
        <div className="mt-auto hidden pt-10 lg:block">
          <div className="rounded-xl border border-slate-700/50 bg-[#111f31] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-white"><span className="size-2 rounded-full bg-cyan-300" /> Developer session active</div>
            <p className="mt-3 text-[11px] leading-5 text-slate-400">Workspace actions are authenticated. Terminal execution requires an additional local-only permission.</p>
          </div>
          <button type="button" onClick={() => { void signOut(); }} disabled={signingOut}
            className="mt-4 w-full rounded-xl border border-slate-700 px-4 py-3 text-left text-sm text-slate-300 transition hover:border-rose-400/50 disabled:opacity-50">⇥ Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253449] bg-[#0c1727]/90 px-5 py-5 sm:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-slate-500">Library Management / Developer</p>
            <p className="mt-1 text-sm font-medium text-slate-200">{view === "files" ? "Workspace explorer" : "Local terminal"}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-2 text-xs font-medium text-cyan-300">Phase 05</span>
            <button type="button" onClick={() => { void signOut(); }} disabled={signingOut}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:border-rose-400/50 disabled:opacity-50 lg:hidden">Sign out</button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:py-10">
          {/* Hide rather than unmount panels when switching tabs so files and terminal history persist. */}
          <div hidden={view !== "files"}><FileExplorer /></div>
          <div hidden={view !== "terminal"}><TerminalConsole configured={terminalConfigured} /></div>
          <footer className="mt-10 border-t border-slate-700/50 pt-5 text-xs leading-6 text-slate-500">
            Developer Workspace · Library Management · Server-managed, root-scoped file operations.
          </footer>
        </main>
      </div>
    </div>
  </div>;
}
