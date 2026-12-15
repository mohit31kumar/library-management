import "server-only";
import { spawn } from "node:child_process";
import { lanModeEnabled } from "@/server/auth/lan-policy";
import { getWorkspaceDirectory } from "./workspace";

const MAX_OUTPUT_MIB = 100;
const MAX_OUTPUT = MAX_OUTPUT_MIB * 1024 * 1024;
const TIMEOUT_MS = 100_000;
const MAX_COMMAND = 10000;

/**
 * Full local shell, not a pretend terminal. Disabled in production and by
 * default; caller must also verify separate developer authentication + Origin.
 *
 * IMPORTANT: cwd does not sandbox a shell. This is for a trusted LOCAL machine
 * only, never for a public or multi-tenant server.
 */
export async function runLocalCommand(command: string, directory = "") {
  if (lanModeEnabled() || process.env.DEVELOPER_TERMINAL_ENABLED !== "true" || process.env.NODE_ENV === "production") {
    throw new Error("Local terminal disabled.");
  }
  if (!command.trim()) return { success: true, output: "", error: "", return_code: 0 };
  if (command.length > MAX_COMMAND || command.includes("\0")) throw new Error("Command is too long or invalid.");
  const cwd = await getWorkspaceDirectory(directory);
  const executable = process.platform === "win32" ? (process.env.ComSpec || "cmd.exe") : "/bin/sh";
  const args = process.platform === "win32" ? ["/d", "/s", "/c", command] : ["-c", command];

  return await new Promise<{ success: boolean; output: string; error: string; return_code: number }>((resolve, reject) => {
    const output: Buffer[] = [];
    const error: Buffer[] = [];
    let size = 0;
    let settled = false;
    const child = spawn(executable, args, {
      cwd, windowsHide: true, shell: false, stdio: ["ignore", "pipe", "pipe"] as const,
      env: {
        PATH: process.env.PATH || "", NODE_ENV: "development",
        HOME: cwd, USERPROFILE: cwd, TMPDIR: cwd, TEMP: cwd, TMP: cwd,
        LANG: "C.UTF-8", SystemRoot: process.env.SystemRoot || "",
      },
    });
    const fail = (reason: string) => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(new Error(reason));
    };
    const timeout = setTimeout(() => fail("Command exceeded 8 seconds."), TIMEOUT_MS);
    const collect = (buffer: Buffer, stream: Buffer[]) => {
      size += buffer.length;
      if (size > MAX_OUTPUT) return fail(`Command output exceeded ${MAX_OUTPUT_MIB} MiB.`);
      stream.push(buffer);
    };
    child.stdout?.on("data", (b: Buffer) => collect(b, output));
    child.stderr?.on("data", (b: Buffer) => collect(b, error));
    child.on("error", () => fail("Could not start the command."));
    child.on("close", (code: number | null) => {
      clearTimeout(timeout);
      if (settled) return;
      settled = true;
      resolve({
        success: code === 0,
        output: Buffer.concat(output).toString("utf8"),
        error: Buffer.concat(error).toString("utf8"),
        return_code: code ?? 1,
      });
    });
  });
}
