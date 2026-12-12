"use client";

import { useRef, useState, type KeyboardEvent } from "react";

type TerminalRecord = { id: number; command: string; output: string; error: string; code: number | null };
type Result = { success: boolean; output?: string; error?: string; return_code?: number };
export function TerminalConsole({ configured }: { configured: boolean; workspaceDirectory?: string }) {
  const [command, setCommand] = useState("");
  const [records, setRecords] = useState<TerminalRecord[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyPosition, setHistoryPosition] = useState(-1);
  const [working, setWorking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function execute() {
    const input = command.trim();
    if (!input || working || !configured) return;
    setWorking(true);
    setHistory((previous) => [...previous.slice(-49), input]);
    setHistoryPosition(-1);
    setCommand("");
    const id = Date.now();
    try {
      const response = await fetch("/api/developer/terminal", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: input }),
      });
      const result: Result = await response.json();
      setRecords((prev) => [...prev.slice(-79), {
        id, command: input, output: result.output || "",
        error: result.error || (response.ok ? "" : "Command rejected."),
        code: result.return_code ?? (result.success ? 0 : 1),
      }]);
    } catch {
      setRecords((prev) => [...prev.slice(-79), { id, command: input, output: "", error: "Unable to contact local terminal.", code: 1 }]);
    } finally {
      setWorking(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 0);
    }
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void execute();
    } else if (event.key === "ArrowUp" && history.length) {
      event.preventDefault();
      const next = historyPosition === -1 ? history.length - 1 : Math.max(0, historyPosition - 1);
      setHistoryPosition(next);
      setCommand(history[next]);
    } else if (event.key === "ArrowDown" && historyPosition !== -1) {
      event.preventDefault();
      const next = historyPosition + 1;
      setHistoryPosition(next < history.length ? next : -1);
      setCommand(next < history.length ? history[next] : "");
    }
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-cyan-300">Developer terminal</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">Command console</h2>
        <p className="mt-2 text-sm text-slate-400">Run local shell commands from the configured workspace.</p>
      </div>
      <span className={"rounded-full border px-3 py-1.5 text-xs font-semibold " +
        (configured ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-200" : "border-amber-400/30 bg-amber-400/10 text-amber-200")}>
        {configured ? "Local terminal configured" : "Shell disabled"}
      </span>
    </div>
    {!configured && <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
      Shell execution is disabled by default. For trusted local development only, set DEVELOPER_TERMINAL_ENABLED=true and start Next.js bound to 127.0.0.1. Shell execution is never enabled in production.
    </div>}
    {configured && <p className="rounded-xl border border-amber-400/20 bg-amber-500/5 px-4 py-3 text-xs leading-5 text-amber-200">
      This is a real local shell, not a sandbox. Commands may access files outside the workspace. Use only on a trusted machine; command execution is limited to 8 seconds and 32 KB output.
    </p>}
    <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#070d16] shadow-xl shadow-black/25">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#131c2b] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-rose-400/70" /><span className="size-2.5 rounded-full bg-amber-400/70" /><span className="size-2.5 rounded-full bg-emerald-400/70" />
          <span className="ml-3 font-mono text-xs text-slate-400">library-dev · workspace shell</span>
        </div>
        <button type="button" onClick={() => setRecords([])} className="text-xs text-slate-400 hover:text-white">Clear output</button>
      </div>
      <div className="h-[370px] overflow-y-auto px-5 py-6 font-mono text-[13px] leading-6 sm:h-[440px]" role="log" aria-live="polite">
        <p className="text-cyan-300">Library DevTools — Local terminal</p>
        <p className="text-slate-500">Type a command and press Enter. Use ↑ / ↓ for history.</p>
        <p className="mt-2 text-slate-600">──────────────────────────────────────</p>
        {records.map((entry) => <div key={entry.id} className="mt-5 min-w-0">
          <p className="break-all text-slate-100"><span className="mr-2 text-cyan-300">❯</span>{entry.command}</p>
          {entry.output && <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-slate-300">{entry.output}</pre>}
          {entry.error && <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-rose-300">{entry.error}</pre>}
          <p className="mt-1 text-[11px] text-slate-600">Exit code: {entry.code ?? "unknown"}</p>
        </div>)}
        <div ref={endRef} />
      </div>
      <div className="flex items-center gap-3 border-t border-white/10 bg-[#0d1624] px-5 py-4">
        <span className="font-mono font-bold text-cyan-300">❯</span>
        <input value={command} onChange={(e) => setCommand(e.target.value)} onKeyDown={onKeyDown}
          autoComplete="off" spellCheck={false} maxLength={1000}
          disabled={!configured || working}
          aria-label="Local shell command" placeholder={configured ? "Enter shell command..." : "Terminal is disabled"}
          className="min-w-0 flex-1 bg-transparent font-mono text-sm text-slate-100 outline-none placeholder:text-slate-600 disabled:opacity-50" />
        <button type="button" disabled={!configured || !command.trim() || working}
          onClick={() => { void execute(); }}
          className="rounded-lg bg-cyan-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-200 disabled:opacity-40">
          {working ? "Running" : "Run"}
        </button>
      </div>
    </section>
  </div>;
}
