/** Pure safety rules for developer workspace operations (unit-testable). */
import path from "node:path";
import { lanHttpsEnabled, lanModeEnabled } from "../auth/lan-policy";

export function relativeWorkspacePath(input: string): string[] {
  if (input.length > 1024 || input.includes("\0")) throw new Error("Invalid path.");
  const standardized = input.replace(/\\/g, "/");
  if (standardized.startsWith("/") || /^[a-zA-Z]:/.test(standardized)) throw new Error("Absolute paths are not allowed.");
  const pieces = standardized.split("/").filter((part) => part !== "" && part !== ".");
  if (pieces.some((part) => part === ".." || part.includes(":"))) throw new Error("Path traversal is not allowed.");
  return pieces;
}

export function isWithinRoot(root: string, candidate: string): boolean {
  const rel = path.relative(root, candidate);
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel));
}

export function safeFileName(name: string): string {
  if (!name || name === "." || name === ".." || name.length > 180 ||
    /[/\\\x00-\x1f:]/.test(name) || name.trim() !== name) {
    throw new Error("Invalid file name.");
  }
  return name;
}

export function developerTerminalMode(): "local" | "lan" | null {
  if (lanModeEnabled()) {
    return lanHttpsEnabled() && process.env.DEVELOPER_LAN_TERMINAL_ENABLED === "true" ? "lan" : null;
  }
  return process.env.DEVELOPER_TERMINAL_ENABLED === "true" && process.env.NODE_ENV !== "production" ? "local" : null;
}

/** Check the request URL and Origin for the loopback development terminal. */
export function localTerminalAllowed(settings: {
  enabled: boolean; nodeEnv: string | undefined; hostname: string;
  origin: string | null; expectedOrigin: string;
}): boolean {
  const loopback = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
  if (!settings.enabled || settings.nodeEnv === "production" || !loopback.has(settings.hostname)) return false;
  if (!settings.origin || settings.origin !== settings.expectedOrigin) return false;
  try {
    return loopback.has(new URL(settings.origin).hostname);
  } catch {
    return false;
  }
}
