"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type FileEntry = { name: string; path: string; type: "folder" | "file" | "link"; size: number | null };
type FileListing = { path: string; entries: FileEntry[]; truncated: boolean };
const empty: FileListing = { path: "", entries: [], truncated: false };
const fmtSize = (n: number | null) => {
  if (n === null) return "—";
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
};
export function FileExplorer() {
  const [current, setCurrent] = useState("");
  const [listing, setListing] = useState<FileListing>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const fileCount = listing.entries.filter((entry) => entry.type === "file").length;
  const folderCount = listing.entries.filter((entry) => entry.type === "folder").length;
  const breadcrumb = current.split("/").filter(Boolean);
  const goTo = (path: string) => {
    setCurrent(path);
    setSuccess("");
    setError("");
  };
  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const response = await fetch("/api/developer/files?path=" + encodeURIComponent(current), { signal: controller.signal, cache: "no-store" });
        const result: FileListing & { error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to list directory.");
        if (active) { setListing(result); setError(""); }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load workspace.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; controller.abort(); };
  }, [current, refreshKey]);

  async function upload() {
    if (!file || uploading) return;
    setUploading(true); setError(""); setSuccess("");
    const body = new FormData();
    body.set("path", current);
    body.set("file", file);
    try {
      const response = await fetch("/api/developer/files/upload", { method: "POST", body });
      const data: { success?: boolean; error?: string; message?: string } = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Upload failed.");
      setSuccess(data.message || "File uploaded.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally { setUploading(false); }
  }
  async function remove(entry: FileEntry) {
    const label = entry.type === "folder" ? "folder and all its contents" : "file";
    if (!window.confirm("Permanently delete " + label + " \"" + entry.name + "\"? This cannot be undone.")) return;
    setError(""); setSuccess("");
    try {
      const response = await fetch("/api/developer/files/delete", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: entry.path }),
      });
      const data: { success?: boolean; error?: string; message?: string } = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Delete failed.");
      setSuccess(data.message || "Deleted.");
      reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); }
  }
  function download(entry: FileEntry) {
    window.location.href = "/api/developer/files/download?path=" + encodeURIComponent(entry.path);
  }

  return <div className="space-y-5">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-cyan-300">File management</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">Workspace explorer</h2>
        <p className="mt-2 text-sm text-slate-400">Browse, upload, download or remove files in the configured workspace.</p>
      </div>
      <button type="button" onClick={reload} className="self-start rounded-xl border border-slate-700 bg-[#142235] px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-cyan-400">
        ↻ Refresh
      </button>
    </div>
    <section className="rounded-2xl border border-slate-700/70 bg-[#111d2d]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 px-5 py-4">
        <nav aria-label="Workspace breadcrumbs" className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
          <button type="button" onClick={() => goTo("")} className="font-semibold text-cyan-300 hover:text-cyan-200">⌂ workspace</button>
          {breadcrumb.map((part, index) => <span key={index} className="inline-flex items-center gap-2">
            <span className="text-slate-600">/</span>
            <button type="button" onClick={() => goTo(breadcrumb.slice(0, index + 1).join("/"))} className="max-w-[180px] truncate text-slate-200 hover:text-cyan-300">{part}</button>
          </span>)}
        </nav>
        <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs text-slate-400">{folderCount} folders · {fileCount} files</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/60 px-5 py-4">
        <p className="text-xs text-slate-400">Directory content · <span className="font-mono text-slate-300">{current || "/"}</span></p>
        <button type="button" onClick={() => goTo(breadcrumb.slice(0, -1).join("/"))} disabled={!breadcrumb.length}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 disabled:opacity-30">↑ Parent folder</button>
      </div>
      {error && <p role="alert" className="mx-5 mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
      {success && <p role="status" className="mx-5 mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-sm text-cyan-200">{success}</p>}
      {loading ? <div className="p-10 text-center text-sm text-slate-400">Reading workspace...</div> : <div className="max-h-[510px] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-[#182538] text-xs uppercase tracking-wider text-slate-400">
            <tr><th className="px-5 py-3.5">Name</th><th className="px-5 py-3.5">Type</th><th className="px-5 py-3.5">Size</th><th className="px-5 py-3.5 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {listing.entries.map((entry) => <tr key={entry.path} className="border-t border-slate-700/40 transition hover:bg-white/[.025]">
              <td className="max-w-[280px] px-5 py-4 text-slate-200">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className={"text-lg " + (entry.type === "folder" ? "text-cyan-300" : "text-slate-400")}>
                    {entry.type === "folder" ? "▣" : entry.type === "link" ? "↗" : "▤"}
                  </span>
                  {entry.type === "folder"
                    ? <button type="button" className="min-w-0 truncate text-left font-semibold hover:text-cyan-300" onClick={() => goTo(entry.path)}>{entry.name}</button>
                    : <span title={entry.name} className="truncate">{entry.name}</span>}
                </div>
              </td>
              <td className="px-5 py-4 text-xs capitalize text-slate-400">{entry.type === "link" ? "Symlink · blocked" : entry.type}</td>
              <td className="px-5 py-4 font-mono text-xs text-slate-400">{fmtSize(entry.size)}</td>
              <td className="px-5 py-4">
                <div className="flex justify-end gap-2">
                  {entry.type === "file" && <button type="button" onClick={() => download(entry)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400">Download</button>}
                  {entry.type !== "link" && <button type="button" onClick={() => { void remove(entry); }} className="rounded-lg border border-rose-500/20 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10">Delete</button>}
                </div>
              </td>
            </tr>)}
            {!listing.entries.length && <tr><td colSpan={4} className="px-5 py-12 text-center text-slate-400">This folder is empty.</td></tr>}
          </tbody>
        </table>
        {listing.truncated && <p className="border-t border-slate-700/50 p-3 text-center text-xs text-amber-200">Showing first 1,000 entries only.</p>}
      </div>}
    </section>
    <section className="rounded-2xl border border-slate-700/70 bg-[#111d2d] p-5">
      <h3 className="text-base font-semibold text-white">Upload file</h3>
      <p className="mt-2 text-sm text-slate-400">Save an existing file into this folder (5 MB maximum). Existing files are never overwritten.</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input ref={fileInput} type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} aria-label="Choose file"
          className="block min-w-0 flex-1 text-sm text-slate-400 file:mr-4 file:rounded-lg file:border-0 file:bg-cyan-300/10 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-cyan-200" />
        <button type="button" disabled={!file || uploading} onClick={() => { void upload(); }}
          className="rounded-xl bg-cyan-300 px-5 py-2.5 font-semibold text-[#0a1220] transition hover:bg-cyan-200 disabled:opacity-40">
          {uploading ? "Uploading..." : "Upload file"}
        </button>
      </div>
    </section>
  </div>;
}
