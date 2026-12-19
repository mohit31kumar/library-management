"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Code2,
  FolderOpen,
  Terminal,
  LogOut,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { FileExplorer } from "./file-explorer";
import { TerminalConsole } from "./terminal-console";
import "./developer-workspace.css";
import { Mohit } from "@shaitanishakti/icons";

type View = "files" | "terminal";

export function DeveloperConsole({
  terminalConfigured,
}: {
  terminalConfigured: boolean;
}) {
  const [view, setView] = useState<View>("files");
  const [directory, setDirectory] = useState("");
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

  return (
    <div className="dev-workspace">
      <aside className="dev-sidebar">
        <div className="dev-brand">
          <span className="dev-brand-icon">
            <Mohit size={40} color="black"/>
          </span>
          <div>
            <strong>Library DevTools</strong>
            <small>Developer workspace</small>
          </div>
        </div>
        <div className="dev-nav-label">WORKSPACE</div>
        <nav aria-label="Developer tools" className="dev-nav">
          <button
            type="button"
            aria-current={view === "files" ? "page" : undefined}
            onClick={() => setView("files")}
          >
            <FolderOpen size={19} /> Workspace explorer
          </button>
          <button
            type="button"
            aria-current={view === "terminal" ? "page" : undefined}
            onClick={() => setView("terminal")}
          >
            <Terminal size={19} /> Terminal
          </button>
        </nav>
        <div className="dev-sidebar-bottom">
          <div className="dev-security">
            <ShieldCheck size={19} />
            <div>
              <strong>Developer session</strong>
              <small>Authenticated workspace access</small>
            </div>
          </div>
          <button
            className="dev-signout"
            type="button"
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            <LogOut size={18} /> {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
      <div className="dev-main">
        <header className="dev-header">
          <div className="dev-crumb">
            <span>Developer</span>
            <ChevronRight size={15} />
            <strong>
              {view === "files" ? "Workspace explorer" : "Terminal"}
            </strong>
          </div>
          <div className="dev-status">
            <span
              className={terminalConfigured ? "dev-dot enabled" : "dev-dot"}
            />
            {terminalConfigured
              ? "Terminal enabled"
              : "Terminal disabled"}
          </div>
        </header>
        <main className="dev-content">
          <div hidden={view !== "files"}>
            <FileExplorer onDirectoryChange={setDirectory} />
          </div>
          <div hidden={view !== "terminal"}>
            <TerminalConsole
              configured={terminalConfigured}
              workspaceDirectory={directory}
            />
          </div>
        </main>
        <footer className="dev-footer">
          Library Management <span>·</span> Developer workspace
        </footer>
      </div>
    </div>
  );
}
