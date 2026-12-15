import "server-only";
import path from "node:path";
import { lstat, readdir, realpath, rm, writeFile, readFile, mkdir, rename } from "node:fs/promises";
import { constants } from "node:fs";
import { developerPanelEnabled } from "./auth";
import { isWithinRoot, relativeWorkspacePath, safeFileName } from "./policy";

const MAX_UPLOAD = 100 * 1024 * 1024 * 1024;
const MAX_DOWNLOAD = 100 * 1024 * 1024 * 1024;

export function developerWorkspaceSetting(): string {
  if (!developerPanelEnabled()) throw new Error("Developer panel is disabled.");
  const configured = process.env.DEVELOPER_WORKSPACE_ROOT;
  if (!configured || !path.isAbsolute(configured)) throw new Error("DEVELOPER_WORKSPACE_ROOT must be an existing absolute directory.");
  const root = path.resolve(configured);
  if (path.parse(root).root === root) throw new Error("Filesystem root cannot be the developer workspace.");
  return root;
}

export async function getWorkspaceRoot(): Promise<string> {
  const configured = developerWorkspaceSetting();
  const stat = await lstat(configured);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error("Developer workspace root must be a real directory.");
  return realpath(configured);
}

async function resolveItem(relativePath: string, allowAbsent = false): Promise<{ root: string; full: string; parts: string[] }> {
  const root = await getWorkspaceRoot();
  const parts = relativeWorkspacePath(relativePath);
  const full = path.resolve(root, ...parts);
  if (!isWithinRoot(root, full)) throw new Error("Path outside workspace.");
  let cursor = root;
  for (let index = 0; index < parts.length; index++) {
    cursor = path.join(cursor, parts[index]);
    try {
      const stat = await lstat(cursor);
      if (stat.isSymbolicLink()) throw new Error("Symbolic links cannot be accessed.");
      if (index < parts.length - 1 && !stat.isDirectory()) throw new Error("Invalid directory.");
    } catch (error) {
      const isLast = index === parts.length - 1;
      if (allowAbsent && isLast && (error as NodeJS.ErrnoException).code === "ENOENT") break;
      throw error;
    }
  }
  return { root, full, parts };
}

export async function listWorkspace(relativePath: string) {
  const target = await resolveItem(relativePath);
  if (!(await lstat(target.full)).isDirectory()) throw new Error("Not a directory.");
  const items = await readdir(target.full, { withFileTypes: true });
  const data = await Promise.all(items.slice(0, 1001).map(async (item) => {
    const type = item.isSymbolicLink() ? "link" : item.isDirectory() ? "folder" : "file";
    const stat = await lstat(path.join(target.full, item.name));
    const size = type === "file" ? stat.size : null;
    return { name: item.name, path: [...target.parts, item.name].join("/"), type, size, modifiedAt: stat.mtime.toISOString() };
  }));
  return { path: target.parts.join("/"), entries: data.slice(0, 1000).sort((a, b) => (
    (a.type === "folder" ? 0 : 1) - (b.type === "folder" ? 0 : 1) || a.name.localeCompare(b.name)
  )), truncated: items.length > 1000 };
}

async function uploadItem(folder: string, file: File): Promise<void> {
  safeFileName(file.name);
  if (!file.size || file.size > MAX_UPLOAD) throw new Error("Upload must be between 1 byte and 5 MB.");
  const directory = await resolveItem(folder);
  if (!(await lstat(directory.full)).isDirectory()) throw new Error("Target is not a folder.");
  const full = path.join(directory.full, file.name);
  await resolveItem([...directory.parts, file.name].join("/"), true);
  // No overwrite; existence checks followed by exclusive creation.
  await writeFile(full, Buffer.from(await file.arrayBuffer()), { flag: "wx", mode: 0o600 });
}

async function deleteItem(relativePath: string): Promise<void> {
  const target = await resolveItem(relativePath);
  if (!target.parts.length) throw new Error("Workspace root cannot be deleted.");
  await rm(target.full, { recursive: true, force: false, maxRetries: 0 });
}

export async function downloadWorkspaceFile(relativePath: string) {
  const target = await resolveItem(relativePath);
  const stat = await lstat(target.full);
  if (!stat.isFile() || stat.size > MAX_DOWNLOAD) throw new Error("File must be smaller than 15 MB.");
  const data = await readFile(target.full, { flag: constants.O_RDONLY | (constants.O_NOFOLLOW || 0) });
  return { name: path.basename(target.full), data };
}

/** New items are created exclusively and never overwrite existing files. */
async function createItem(folder: string, name: string, type: "file" | "folder") {
  safeFileName(name);
  const directory = await resolveItem(folder);
  if (!(await lstat(directory.full)).isDirectory()) throw new Error("Target is not a folder.");
  const target = await resolveItem([...directory.parts, name].join("/"), true);
  if (type === "folder") await mkdir(target.full, { mode: 0o700 });
  else await writeFile(target.full, "", { flag: "wx", mode: 0o600 });
}

/** Serialize mutations within this process; the configured directory must be trusted. */
let mutationQueue: Promise<unknown> = Promise.resolve();
function mutate<T>(action: () => Promise<T>): Promise<T> {
  const operation = mutationQueue.then(action);
  mutationQueue = operation.catch(() => undefined);
  return operation;
}
export const uploadWorkspaceFile = (folder: string, file: File) => mutate(() => uploadItem(folder, file));
export const deleteWorkspaceItem = (relativePath: string) => mutate(() => deleteItem(relativePath));
export const createWorkspaceItem = (folder: string, name: string, type: "file" | "folder") => mutate(() => createItem(folder, name, type));
export function renameWorkspaceItem(relativePath: string, name: string): Promise<void> {
  return mutate(async () => {
    safeFileName(name);
    const source = await resolveItem(relativePath);
    if (!source.parts.length) throw new Error("Workspace root cannot be renamed.");
    if (source.parts.at(-1) === name) return;
    const target = await resolveItem([...source.parts.slice(0, -1), name].join("/"), true);
    try {
      await lstat(target.full);
      throw Object.assign(new Error("An item already exists with that name."), { code: "EEXIST" });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    await rename(source.full, target.full);
  });
}

export async function getWorkspaceDirectory(relativePath: string): Promise<string> {
  const target = await resolveItem(relativePath);
  if (!(await lstat(target.full)).isDirectory()) throw new Error("Not a directory.");
  return target.full;
}
