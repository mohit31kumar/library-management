/** Pure safety rules for developer workspace operations (unit-testable). */
import path from "node:path";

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

function enabled(value: string | undefined): boolean {
  // Unset is enabled; an explicit false or invalid value disables access.
  return value === undefined || value.trim().toLowerCase() === "true";
}
export function developerAccessEnabled(): boolean {
  return enabled(process.env.DEVELOPER_PANEL_ENABLED);
}
export function developerTerminalEnabled(): boolean {
  // Preserve explicit restrictions from legacy LAN configurations during upgrade.
  return developerAccessEnabled() && enabled(process.env.DEVELOPER_TERMINAL_ENABLED) &&
    enabled(process.env.DEVELOPER_LAN_TERMINAL_ENABLED);
}
