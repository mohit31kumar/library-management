import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { startManagedServer } from "./managed-server";
import { lanHosts, LAN_PORT } from "../src/server/auth/lan-policy";

const root = process.cwd();
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");

if (Number(process.versions.node.split(".")[0]) < 22 || !existsSync(nextCli) ||
  !existsSync(path.join(root, ".env.local"))) {
  console.error("Run the platform setup script, install Node.js 22+ and configure .env.local first.");
  process.exit(1);
}

Object.assign(process.env, { NODE_ENV: "production" });
loadEnvConfig(root, false);
const certFile = process.env.LAN_TLS_CERT_FILE;
const keyFile = process.env.LAN_TLS_KEY_FILE;
if (Boolean(certFile) !== Boolean(keyFile) || (certFile && keyFile &&
  (!existsSync(certFile) || !existsSync(keyFile)))) {
  console.error("Set LAN_TLS_CERT_FILE and LAN_TLS_KEY_FILE to existing PEM files, or leave both unset for HTTP.");
  process.exit(1);
}
const https = true;
const developer = process.env.DEVELOPER_PANEL_ENABLED === "true";
const terminalRequested = process.env.DEVELOPER_LAN_TERMINAL_ENABLED === "true";
const terminalEnabled = https && developer && terminalRequested;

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
  LIBRARY_LAN_HTTPS: String(https),
  DEVELOPER_LAN_TERMINAL_ENABLED: String(terminalEnabled),
};

console.log("Building the application for local-network use...");
const build = spawnSync(process.execPath, [nextCli, "build"], { cwd: root, env, stdio: "inherit" });
if (build.error) console.error("Unable to launch the build:", build.error.message);
if (build.status !== 0) process.exit(build.status ?? 1);

console.log("\nLocal-network access" + (https ? " (HTTPS):" : " (trusted private networks only; HTTP is unencrypted):"));
for (const host of hosts) {
  const url = `${https ? "https" : "http"}://${host}:${LAN_PORT}`;
  console.log("  Visitor: " + url + "/");
  console.log("  Admin:   " + url + "/admin");
  if (developer) console.log("  Developer: " + url + "/developer/login");
}
if (hosts.length === 2) console.warn("No private IPv4 address found. Connect to the LAN and restart.");
console.log("Allow inbound TCP " + LAN_PORT + " on the private-network firewall if required.");
if (terminalEnabled) console.log("Developer terminal enabled for HTTPS LAN sign-ins.");
else if (terminalRequested) console.warn("The developer terminal requires HTTPS and DEVELOPER_PANEL_ENABLED=true.");
console.log("Do not port-forward this service.");

const server = ["start", "--hostname", "0.0.0.0", "--port", String(LAN_PORT)];
const command = https ? ["--import", "tsx", path.join(root, "scripts", "serve-lan-https.ts")] : undefined;
void startManagedServer(server, env, command).catch(() => {
  console.error("Could not start the application. Verify the database configuration.");
  process.exitCode = 1;
});
