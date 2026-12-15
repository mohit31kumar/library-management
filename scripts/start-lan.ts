import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { lanHosts, LAN_PORT } from "../src/server/auth/lan-policy";

const root = process.cwd();
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");

if (Number(process.versions.node.split(".")[0]) < 22 || !existsSync(nextCli) ||
    !existsSync(path.join(root, ".env.local"))) {
  console.error("Run the platform setup script, install Node.js 22+ and configure .env.local first.");
  process.exit(1);
}

let addresses: string[] = [];
try {
  addresses = Object.values(networkInterfaces()).flatMap(entries =>
    (entries ?? []).filter(entry => entry.family === "IPv4" && !entry.internal)
      .map(entry => entry.address));
} catch {
  console.warn("Could not enumerate network interfaces. Only localhost will be authorized.");
}

const hosts = lanHosts(addresses);
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "production",
  LIBRARY_LAN_MODE: "true",
  LIBRARY_LAN_HOSTS: hosts.join(","),
  DEVELOPER_PANEL_ENABLED: "false",
  DEVELOPER_TERMINAL_ENABLED: "false",
};

console.log("Building the application for local-network use...");
const build = spawnSync(process.execPath, [nextCli, "build"], { cwd: root, env, stdio: "inherit" });
if (build.error) console.error("Unable to launch the build:", build.error.message);
if (build.status !== 0) process.exit(build.status ?? 1);

console.log("\nLocal-network access (trusted private networks only; HTTP is unencrypted):");
for (const host of hosts) {
  const url = "http://" + host + ":" + LAN_PORT;
  console.log("  Visitor: " + url + "/");
  console.log("  Admin:   " + url + "/admin");
}
if (hosts.length === 2) console.warn("No private IPv4 address found. Connect to the LAN and restart.");
console.log("Allow inbound TCP " + LAN_PORT + " on the private-network firewall if required.");
console.log("Developer workspace and terminal are disabled in LAN mode. Do not port-forward this service.");

const child = spawn(process.execPath, [nextCli, "start", "--hostname", "0.0.0.0", "--port", String(LAN_PORT)], {
  cwd: root, env, stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => child.kill(signal));
}
child.on("error", error => {
  console.error("Unable to launch the server:", error.message);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : signal === "SIGTERM" ? 143 : 1);
});
