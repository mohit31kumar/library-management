"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowDownToLine,
  Check,
  Clipboard,
  FolderOpen,
  LoaderCircle,
  Plus,
  Play,
  Terminal,
  Trash2,
  X,
} from "lucide-react";

type RecordEntry = {
  id: number;
  command: string;
  cwd: string;
  output: string;
  error: string;
  code: number | null;
  duration?: number;
  running?: boolean;
};
type Tab = {
  id: number;
  cwd: string;
  input: string;
  history: string[];
  historyIndex: number;
  draft: string;
  records: RecordEntry[];
};
type Result = {
  success: boolean;
  output?: string;
  error?: string;
  return_code?: number;
};
const makeTab = (id: number, cwd = ""): Tab => ({
  id,
  cwd,
  input: "",
  history: [],
  historyIndex: -1,
  draft: "",
  records: [],
});

export function TerminalConsole({
  configured,
  workspaceDirectory,
}: {
  configured: boolean;
  workspaceDirectory: string;
}) {
  const [tabs, setTabs] = useState<Tab[]>([makeTab(1)]);
  const [activeId, setActiveId] = useState(1);
  const [runningId, setRunningId] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [copyStatus, setCopyStatus] = useState("");
  const nextId = useRef(2);
  const output = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const active = tabs.find((t) => t.id === activeId) || tabs[0];
  const last = active.records.at(-1);
  const running = runningId !== null;

  function patch(id: number, change: (tab: Tab) => Tab) {
    setTabs((prev) => prev.map((tab) => (tab.id === id ? change(tab) : tab)));
  }
  function newTab() {
    if (tabs.length >= 6) return;
    const id = nextId.current++;
    setTabs((prev) => [...prev, makeTab(id, active.cwd)]);
    setActiveId(id);
    setCopyStatus("");
  }
  function closeTab(id: number) {
    if (id === runningId || tabs.length === 1) return;
    if (activeId === id) setActiveId(tabs.find((t) => t.id !== id)!.id);
    setTabs((prev) => prev.filter((t) => t.id !== id));
    setCopyStatus("");
  }
  function setCwd(cwd: string) {
    if (runningId === active.id) return;
    patch(active.id, (tab) => ({ ...tab, cwd }));
  }

  useEffect(() => {
    if (follow && output.current)
      output.current.scrollTop = output.current.scrollHeight;
  }, [active.id, active.records, follow]);

  async function execute() {
    const command = active.input.trim();
    if (!configured || running || !command) return;
    const tabId = active.id;
    const cwd = active.cwd;
    const started = Date.now();
    setRunningId(tabId);
    setCopyStatus("");
    patch(tabId, (tab) => ({
      ...tab,
      input: "",
      draft: "",
      historyIndex: -1,
      history: [...tab.history.slice(-49), command],
      records: [
        ...tab.records.slice(-79),
        {
          id: started,
          command,
          cwd,
          output: "",
          error: "",
          code: null,
          running: true,
        },
      ],
    }));
    let result: Result;
    try {
      const response = await fetch("/api/developer/terminal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command, cwd }),
      });
      result = await response.json();
      if (!response.ok && !result.error) result.error = "Command rejected.";
    } catch {
      result = { success: false, error: "Unable to contact local terminal." };
    }
    patch(tabId, (tab) => ({
      ...tab,
      records: tab.records.map((record) =>
        record.id === started
          ? {
              ...record,
              running: false,
              output: result.output || "",
              error: result.error || "",
              code: result.return_code ?? null,
              duration: Date.now() - started,
            }
          : record,
      ),
    }));
    setRunningId(null);
    input.current?.focus();
  }
  function keyboard(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void execute();
    } else if (event.key === "ArrowUp" && active.history.length) {
      event.preventDefault();
      patch(active.id, (tab) => {
        const index =
          tab.historyIndex === -1
            ? tab.history.length - 1
            : Math.max(0, tab.historyIndex - 1);
        return {
          ...tab,
          draft: tab.historyIndex === -1 ? tab.input : tab.draft,
          historyIndex: index,
          input: tab.history[index],
        };
      });
    } else if (event.key === "ArrowDown" && active.historyIndex !== -1) {
      event.preventDefault();
      patch(active.id, (tab) => {
        const next = tab.historyIndex + 1;
        return {
          ...tab,
          historyIndex: next < tab.history.length ? next : -1,
          input: next < tab.history.length ? tab.history[next] : tab.draft,
        };
      });
    }
  }
  async function copyOutput() {
    const transcript = active.records
      .map((r) =>
        [
          "workspace/" + r.cwd + " $ " + r.command,
          r.output,
          r.error,
          r.running ? "Running…" : "Exit: " + (r.code ?? "Unknown"),
        ]
          .filter(Boolean)
          .join("\n"),
      )
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(transcript);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Clipboard unavailable");
    }
  }

  return (
    <>
      <div className="dev-page-heading">
        <div>
          <span className="dev-eyebrow">DEVELOPER TOOLS</span>
          <h1>Terminal</h1>
          <p>
            Manage local command sessions independently of your file browser.
          </p>
        </div>
        <button
          className="dev-btn primary"
          type="button"
          onClick={newTab}
          disabled={tabs.length >= 6}
        >
          <Plus size={16} /> New terminal
        </button>
      </div>
      <div
        className={"dev-terminal-notice " + (configured ? "configured" : "")}
        role="note"
      >
        <strong>
          {configured ? "Local execution only" : "Terminal is disabled"}
        </strong>
        <span>
          {configured
            ? "This is a real shell, not a sandbox. Commands can access files outside the workspace. Each command runs separately (8-second timeout, 32 KB output limit); interactive programs and persistent shell state are not supported."
            : "Enable DEVELOPER_TERMINAL_ENABLED=true only on a trusted development machine bound to 127.0.0.1. Execution is never available in production."}
        </span>
      </div>
      <section className="dev-terminal">
        <div className="dev-terminal-tabs">
          <div className="dev-tab-list" aria-label="Terminal sessions">
            {tabs.map((tab) => (
              <div
                key={tab.id}
                className={
                  "dev-terminal-tab" + (tab.id === active.id ? " active" : "")
                }
              >
                <button
                  type="button"
                  aria-pressed={tab.id === active.id}
                  onClick={() => {
                    setActiveId(tab.id);
                    setCopyStatus("");
                  }}
                >
                  <Terminal size={15} /> Terminal {tab.id}
                  {runningId === tab.id && (
                    <LoaderCircle size={13} className="dev-spin" />
                  )}
                </button>
                <button
                  type="button"
                  title={"Close terminal " + tab.id}
                  aria-label={"Close terminal " + tab.id}
                  onClick={() => closeTab(tab.id)}
                  disabled={tabs.length === 1 || runningId === tab.id}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            title="New terminal"
            aria-label="New terminal"
            className="dev-terminal-icon"
            onClick={newTab}
            disabled={tabs.length >= 6}
          >
            <Plus size={17} />
          </button>
        </div>
        <div className="dev-terminal-toolbar">
          <div className="dev-cwd">
            <FolderOpen size={16} />
            <code title={"workspace/" + active.cwd}>
              workspace/{active.cwd}
            </code>
          </div>
          <div className="dev-terminal-actions">
            <button
              type="button"
              disabled={
                runningId === active.id || active.cwd === workspaceDirectory
              }
              onClick={() => setCwd(workspaceDirectory)}
            >
              Use explorer folder
            </button>
            <button
              type="button"
              disabled={runningId === active.id || !active.cwd}
              onClick={() => setCwd("")}
            >
              Root
            </button>
            <button
              type="button"
              title="Copy output"
              disabled={!active.records.length}
              onClick={() => void copyOutput()}
            >
              {copyStatus === "Copied" ? (
                <Check size={15} />
              ) : (
                <Clipboard size={15} />
              )}{" "}
              {copyStatus || "Copy"}
            </button>
            <button
              type="button"
              disabled={runningId === active.id || !active.records.length}
              onClick={() => {
                patch(active.id, (t) => ({ ...t, records: [] }));
                setCopyStatus("");
              }}
            >
              <Trash2 size={15} /> Clear
            </button>
          </div>
        </div>
        <div
          className="dev-terminal-output"
          role="log"
          aria-live="polite"
          ref={output}
        >
          <div className="dev-terminal-welcome">
            <strong>Library DevTools terminal</strong>
            <p>
              Enter a command to execute. Use ↑ and ↓ to navigate command
              history.
            </p>
            <p>
              Working directories are set per tab; a shell <code>cd</code> does
              not persist.
            </p>
          </div>
          {active.records.map((record) => (
            <div className="dev-command-record" key={record.id}>
              <div className="dev-command-line">
                <span>workspace/{record.cwd} $</span> {record.command}
              </div>
              {record.running ? (
                <p className="dev-command-running">
                  <LoaderCircle className="dev-spin" size={15} /> Running
                  command…
                </p>
              ) : (
                <>
                  {record.output && <pre>{record.output}</pre>}
                  {record.error && (
                    <pre className="dev-terminal-error">{record.error}</pre>
                  )}
                  <p
                    className={
                      "dev-command-exit " + (record.code === 0 ? "ok" : "fail")
                    }
                  >
                    {record.code === 0
                      ? "Completed"
                      : record.code === null
                        ? "No exit code returned"
                        : "Exit " + record.code}{" "}
                    · {record.duration} ms
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
        <div className="dev-terminal-input">
          <span aria-hidden="true">$</span>
          <input
            ref={input}
            aria-label="Local shell command"
            value={active.input}
            onChange={(e) =>
              patch(active.id, (t) => ({
                ...t,
                input: e.target.value,
                historyIndex: -1,
              }))
            }
            onKeyDown={keyboard}
            maxLength={1000}
            autoComplete="off"
            spellCheck={false}
            disabled={!configured || running}
            placeholder={
              configured
                ? running
                  ? "A command is running…"
                  : "Type a command and press Enter"
                : "Execution disabled"
            }
          />
          <button
            type="button"
            disabled={!configured || running || !active.input.trim()}
            onClick={() => void execute()}
          >
            {running ? (
              <LoaderCircle size={16} className="dev-spin" />
            ) : (
              <Play size={16} />
            )}{" "}
            {running ? "Running" : "Run"}
          </button>
        </div>
        <div className="dev-terminal-status">
          <span>
            <span
              className={"dev-dot " + (configured && !running ? "enabled" : "")}
            />
            {running ? "Command running" : configured ? "Ready" : "Disabled"}
          </span>
          <span>
            {last && !last.running
              ? "Last exit: " + (last.code ?? "unknown")
              : "One command at a time"}
          </span>
          <button
            aria-pressed={follow}
            type="button"
            onClick={() => setFollow((v) => !v)}
          >
            <ArrowDownToLine size={14} /> Auto-scroll {follow ? "on" : "off"}
          </button>
        </div>
      </section>
    </>
  );
}
