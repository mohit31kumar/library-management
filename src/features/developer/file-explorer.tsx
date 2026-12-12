"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Download,
  File,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Link2,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type FileEntry = {
  name: string;
  path: string;
  type: "folder" | "file" | "link";
  size: number | null;
  modifiedAt: string;
};
type Listing = { path: string; entries: FileEntry[]; truncated: boolean };
type Sort = "name" | "type" | "size" | "modifiedAt";
type Dialog =
  { kind: "file" | "folder" } | { kind: "rename" | "delete"; entry: FileEntry };
const empty: Listing = { path: "", entries: [], truncated: false };
const formatSize = (n: number | null) =>
  n === null
    ? "—"
    : n < 1024
      ? n + " B"
      : n < 1048576
        ? (n / 1024).toFixed(1) + " KB"
        : (n / 1048576).toFixed(1) + " MB";
const parent = (path: string) => path.split("/").slice(0, -1).join("/");
async function getListing(
  path: string,
  signal?: AbortSignal,
): Promise<Listing> {
  const response = await fetch(
    "/api/developer/files?path=" + encodeURIComponent(path),
    { signal, cache: "no-store" },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Unable to list folder.");
  return result;
}

export function FileExplorer({
  onDirectoryChange,
}: {
  onDirectoryChange: (path: string) => void;
}) {
  const [navigation, setNavigation] = useState({ paths: [""], index: 0 });
  const current = navigation.paths[navigation.index];
  const [listing, setListing] = useState<Listing>(empty);
  const [tree, setTree] = useState<Record<string, FileEntry[]>>({});
  const [expanded, setExpanded] = useState<string[]>([""]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const [ascending, setAscending] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [name, setName] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const parts = current.split("/").filter(Boolean);
  const selection =
    listing.path === current
      ? listing.entries.find((e) => e.path === selected)
      : undefined;
  const blocked = busy || loading;
  const displayed = listing.path === current ? listing.entries : [];
  const visible = displayed
    .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const folders = Number(b.type === "folder") - Number(a.type === "folder");
      if (folders) return folders;
      const order =
        sort === "size"
          ? (a.size ?? -1) - (b.size ?? -1)
          : a[sort].localeCompare(b[sort], undefined, { numeric: true });
      return (ascending ? order : -order) || a.name.localeCompare(b.name);
    });

  function go(path: string) {
    if (busy || path === current) return;
    setSelected(null);
    setQuery("");
    setError("");
    setNotice("");
    setNavigation((prev) => ({
      paths: [...prev.paths.slice(0, prev.index + 1), path],
      index: prev.index + 1,
    }));
    setExpanded((prev) =>
      Array.from(
        new Set([
          ...prev,
          "",
          ...path
            .split("/")
            .filter(Boolean)
            .map((_, i, a) => a.slice(0, i + 1).join("/")),
        ]),
      ),
    );
  }
  function step(delta: number) {
    if (busy) return;
    setSelected(null);
    setQuery("");
    setError("");
    setNotice("");
    setNavigation((prev) => ({
      ...prev,
      index: Math.max(0, Math.min(prev.paths.length - 1, prev.index + delta)),
    }));
  }
  function reload() {
    setRefresh((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const data = await getListing(current, controller.signal);
        if (controller.signal.aborted) return;
        setListing(data);
        setSelected(null);
        setTree((prev) => ({
          ...prev,
          [current]: data.entries.filter((e) => e.type === "folder"),
        }));
        onDirectoryChange(data.path);
      } catch (e) {
        if (!controller.signal.aborted) {
          setListing({ ...empty, path: current });
          setError(
            e instanceof Error ? e.message : "Unable to load workspace.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [current, refresh, onDirectoryChange]);

  async function toggle(path: string) {
    if (expanded.includes(path)) {
      setExpanded((prev) => prev.filter((p) => p !== path));
      return;
    }
    setExpanded((prev) => [...prev, path]);
    try {
      const data = await getListing(path);
      setTree((prev) => ({
        ...prev,
        [path]: data.entries.filter((e) => e.type === "folder"),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to expand folder.");
      setExpanded((prev) => prev.filter((p) => p !== path));
    }
  }
  function openDialog(value: Dialog) {
    setError("");
    setNotice("");
    setName(value.kind === "rename" ? value.entry.name : "");
    setDialog(value);
  }
  useEffect(() => {
    if (dialog && modal.current && !modal.current.open) {
      modal.current.showModal();
      modal.current.querySelector("input")?.focus();
    }
  }, [dialog]);
  function closeDialog() {
    modal.current?.close();
    setDialog(null);
  }
  async function mutate(event: FormEvent) {
    event.preventDefault();
    if (!dialog || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body =
        dialog.kind === "delete"
          ? { path: dialog.entry.path }
          : dialog.kind === "rename"
            ? { action: "rename", path: dialog.entry.path, name }
            : { action: "create", path: current, name, type: dialog.kind };
      const response = await fetch(
        dialog.kind === "delete"
          ? "/api/developer/files/delete"
          : "/api/developer/files",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success)
        throw new Error(result.error || "Operation failed.");
      if (dialog.kind === "rename" || dialog.kind === "delete") {
        const target = dialog.entry.path;
        setTree((prev) =>
          Object.fromEntries(
            Object.entries(prev).filter(
              ([p]) => p !== target && !p.startsWith(target + "/"),
            ),
          ),
        );
        setExpanded((prev) =>
          prev.filter((p) => p !== target && !p.startsWith(target + "/")),
        );
      }
      setNotice(result.message || "Operation completed.");
      closeDialog();
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }
  async function upload(files: FileList | null) {
    if (!files?.length || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const failures: string[] = [];
    let count = 0;
    for (const file of Array.from(files)) {
      try {
        const body = new FormData();
        body.set("path", current);
        body.set("file", file);
        const response = await fetch("/api/developer/files/upload", {
          method: "POST",
          body,
        });
        const result = await response.json();
        if (!response.ok || !result.success)
          throw new Error(result.error || "Upload failed.");
        count++;
      } catch (e) {
        failures.push(
          file.name +
            ": " +
            (e instanceof Error ? e.message : "Upload failed."),
        );
      }
    }
    if (count) {
      setNotice(count + (count === 1 ? " file uploaded." : " files uploaded."));
      reload();
    }
    if (failures.length) setError(failures.join(" · "));
    if (picker.current) picker.current.value = "";
    setBusy(false);
  }
  async function download(entry: FileEntry) {
    if (blocked) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        "/api/developer/files/download?path=" + encodeURIComponent(entry.path),
        { cache: "no-store" },
      );
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Download failed.");
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = entry.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed.");
    } finally {
      setBusy(false);
    }
  }
  function treeItem(path: string, label: string, level: number) {
    const isOpen = expanded.includes(path);
    return (
      <div key={path}>
        <div
          className={"dev-tree-row" + (current === path ? " active" : "")}
          style={{ paddingLeft: 8 + level * 14 }}
        >
          <button
            className="dev-tree-toggle"
            title={isOpen ? "Collapse " + label : "Expand " + label}
            aria-label={isOpen ? "Collapse " + label : "Expand " + label}
            aria-expanded={isOpen}
            type="button"
            disabled={busy}
            onClick={() => void toggle(path)}
          >
            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          <button
            className="dev-tree-name"
            type="button"
            onClick={() => go(path)}
            disabled={busy}
            title={label}
          >
            {path ? (
              isOpen ? (
                <FolderOpen size={17} />
              ) : (
                <Folder size={17} />
              )
            ) : (
              <HardDrive size={17} />
            )}
            <span>{label}</span>
          </button>
        </div>
        {isOpen &&
          (tree[path] || []).map((e) => treeItem(e.path, e.name, level + 1))}
      </div>
    );
  }
  const chooseSort = (key: Sort) => {
    if (sort === key) setAscending((a) => !a);
    else {
      setSort(key);
      setAscending(true);
    }
  };
  const icon = (entry: FileEntry) =>
    entry.type === "folder" ? (
      <Folder className="dev-folder-icon" size={21} />
    ) : entry.type === "link" ? (
      <Link2 size={19} />
    ) : (
      <File className="dev-file-icon" size={20} />
    );

  return (
    <>
      <div className="dev-page-heading">
        <div>
          <span className="dev-eyebrow">DEVELOPER TOOLS</span>
          <h1>Workspace explorer</h1>
          <p>Manage files and folders in your configured workspace.</p>
        </div>
        <button
          className="dev-btn primary"
          type="button"
          disabled={blocked}
          onClick={() => picker.current?.click()}
        >
          <Upload size={16} /> Upload files
        </button>
        <input
          ref={picker}
          hidden
          type="file"
          multiple
          onChange={(e) => void upload(e.target.files)}
        />
      </div>
      <section className="dev-explorer">
        <div className="dev-tree">
          <div className="dev-panel-heading">
            <strong>Folders</strong>
            <button
              className="dev-icon-btn"
              type="button"
              title="Refresh current folder"
              aria-label="Refresh current folder"
              disabled={blocked}
              onClick={() => {
                setError("");
                reload();
              }}
            >
              <RefreshCw size={15} />
            </button>
          </div>
          <div className="dev-tree-content">{treeItem("", "Workspace", 0)}</div>
          <div className="dev-tree-foot">Root-scoped workspace</div>
        </div>
        <div className="dev-file-pane">
          <div className="dev-file-nav">
            <div className="dev-nav-arrows">
              <button
                className="dev-icon-btn"
                type="button"
                title="Back"
                aria-label="Back"
                disabled={busy || navigation.index === 0}
                onClick={() => step(-1)}
              >
                <ArrowLeft size={18} />
              </button>
              <button
                className="dev-icon-btn"
                type="button"
                title="Forward"
                aria-label="Forward"
                disabled={
                  busy || navigation.index === navigation.paths.length - 1
                }
                onClick={() => step(1)}
              >
                <ArrowRight size={18} />
              </button>
              <button
                className="dev-icon-btn"
                type="button"
                title="Parent folder"
                aria-label="Parent folder"
                disabled={busy || !current}
                onClick={() => go(parent(current))}
              >
                <ArrowUp size={18} />
              </button>
            </div>
            <nav className="dev-breadcrumb" aria-label="Workspace breadcrumbs">
              <button type="button" disabled={busy} onClick={() => go("")}>
                Workspace
              </button>
              {parts.map((part, i) => (
                <span key={i}>
                  <ChevronRight size={14} />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => go(parts.slice(0, i + 1).join("/"))}
                  >
                    {part}
                  </button>
                </span>
              ))}
            </nav>
          </div>
          <div className="dev-file-tools">
            <div className="dev-tool-group">
              <button
                className="dev-btn"
                type="button"
                disabled={blocked}
                onClick={() => openDialog({ kind: "folder" })}
              >
                <FolderPlus size={16} /> New folder
              </button>
              <button
                className="dev-btn"
                type="button"
                disabled={blocked}
                onClick={() => openDialog({ kind: "file" })}
              >
                <FilePlus size={16} /> New file
              </button>
            </div>
            <label className="dev-search">
              <Search size={17} />
              <input
                aria-label="Search current folder"
                placeholder="Search files…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                >
                  <X size={15} />
                </button>
              )}
            </label>
          </div>
          {!dialog && error && (
            <div className="dev-alert error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <div className="dev-alert success" role="status">
              {notice}
            </div>
          )}
          {busy && (
            <div className="dev-alert" role="status">
              <LoaderCircle size={15} className="dev-spin" /> Working…
            </div>
          )}
          <div className="dev-table-wrap" aria-busy={loading}>
            <table className="dev-file-table">
              <thead>
                <tr>
                  {(
                    [
                      ["name", "Name"],
                      ["type", "Type"],
                      ["size", "Size"],
                      ["modifiedAt", "Modified"],
                    ] as const
                  ).map(([key, label]) => (
                    <th
                      key={key}
                      aria-sort={
                        sort === key
                          ? ascending
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button type="button" onClick={() => chooseSort(key)}>
                        {label}
                        {sort === key && (
                          <ChevronDown
                            size={13}
                            style={{
                              transform: ascending ? "none" : "rotate(180deg)",
                            }}
                          />
                        )}
                      </button>
                    </th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="dev-empty">
                      <LoaderCircle className="dev-spin" size={25} /> Reading
                      workspace…
                    </td>
                  </tr>
                ) : visible.length ? (
                  visible.map((entry) => (
                    <tr
                      key={entry.path}
                      className={selected === entry.path ? "selected" : ""}
                      onClick={() => setSelected(entry.path)}
                      onDoubleClick={() =>
                        entry.type === "folder" && go(entry.path)
                      }
                    >
                      <td>
                        <button
                          className="dev-filename"
                          type="button"
                          onClick={(e) => {
                            setSelected(entry.path);
                            if (entry.type === "folder" && e.detail === 0)
                              go(entry.path);
                          }}
                          title={entry.name}
                        >
                          {icon(entry)}
                          <span>{entry.name}</span>
                        </button>
                      </td>
                      <td>
                        {entry.type === "link"
                          ? "Blocked link"
                          : entry.type === "folder"
                            ? "Folder"
                            : "File"}
                      </td>
                      <td>{formatSize(entry.size)}</td>
                      <td>
                        {new Date(entry.modifiedAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </td>
                      <td>
                        <div
                          className="dev-row-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {entry.type !== "link" && (
                            <>
                              <button
                                className="dev-icon-btn"
                                type="button"
                                title={"Rename " + entry.name}
                                aria-label={"Rename " + entry.name}
                                disabled={blocked}
                                onClick={() =>
                                  openDialog({ kind: "rename", entry })
                                }
                              >
                                <Pencil size={15} />
                              </button>
                              {entry.type === "file" && (
                                <button
                                  className="dev-icon-btn"
                                  type="button"
                                  title={"Download " + entry.name}
                                  aria-label={"Download " + entry.name}
                                  disabled={blocked}
                                  onClick={() => void download(entry)}
                                >
                                  <Download size={16} />
                                </button>
                              )}
                              <button
                                className="dev-icon-btn danger"
                                type="button"
                                title={"Delete " + entry.name}
                                aria-label={"Delete " + entry.name}
                                disabled={blocked}
                                onClick={() =>
                                  openDialog({ kind: "delete", entry })
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="dev-empty">
                      <FolderOpen size={34} />
                      <strong>
                        {error
                          ? "Folder unavailable"
                          : query
                            ? "No matching items"
                            : "This folder is empty"}
                      </strong>
                      <span>
                        {query
                          ? "Try another search."
                          : "Create a file or folder, or upload files."}
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="dev-file-status">
            <span>
              {visible.length} of {displayed.length} items
              {listing.truncated ? " · First 1,000 entries only" : ""}
            </span>
            <span>
              {selection
                ? "Selected: " +
                  selection.name +
                  " · " +
                  selection.type +
                  " · " +
                  formatSize(selection.size) +
                  " · " +
                  new Date(selection.modifiedAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Double-click folder to open · Upload ≤ 5 MB"}
            </span>
          </div>
        </div>
      </section>
      <dialog
        ref={modal}
        className="dev-dialog"
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else closeDialog();
        }}
      >
        {dialog && (
          <form onSubmit={mutate}>
            <div className="dev-dialog-heading">
              <h2>
                {dialog.kind === "delete"
                  ? "Delete item?"
                  : dialog.kind === "rename"
                    ? "Rename item"
                    : "New " + dialog.kind}
              </h2>
              <button
                type="button"
                className="dev-icon-btn"
                aria-label="Close"
                disabled={busy}
                onClick={closeDialog}
              >
                <X size={20} />
              </button>
            </div>
            {dialog.kind === "delete" ? (
              <p>
                Permanently delete <strong>{dialog.entry.name}</strong>
                {dialog.entry.type === "folder" ? " and all its contents" : ""}?
                This cannot be undone.
              </p>
            ) : (
              <label className="dev-form-label">
                Name
                <input
                  required
                  maxLength={180}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter a name"
                />
              </label>
            )}
            {error && (
              <div role="alert" className="dev-alert error">
                {error}
              </div>
            )}
            <div className="dev-dialog-actions">
              <button
                className="dev-btn"
                type="button"
                disabled={busy}
                onClick={closeDialog}
              >
                Cancel
              </button>
              <button
                className={
                  "dev-btn " + (dialog.kind === "delete" ? "delete" : "primary")
                }
                type="submit"
                disabled={busy || (dialog.kind !== "delete" && !name.trim())}
              >
                {busy
                  ? "Working…"
                  : dialog.kind === "delete"
                    ? "Delete"
                    : dialog.kind === "rename"
                      ? "Rename"
                      : "Create"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
