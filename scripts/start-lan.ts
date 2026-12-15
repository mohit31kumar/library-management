import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { startManagedServer } from "./managed-server";

const root = process.cwd();
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
if (Number(process.versions.node.split(".")[0]) < 22 || !existsSync(nextCli) ||
    !existsSync(path.join(root, ".env.local"))) {
  console.error("Run setup and configure .env.local first (Node.js 22+ required).");
  process.exit(1);
}
Object.assign(process.env, { NODE_ENV: "production" });
loadEnvConfig(root, false);
const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "production" };
console.log("Building the application for private HTTP network use...");
const build = spawnSync(process.execPath, [nextCli, "build"], { cwd: root, env, stdio: "inherit" });
if (build.error) console.error("Unable to launch the build:", build.error.message);
if (build.status !== 0) process.exit(build.status ?? 1);
void startManagedServer(["start", ...process.argv.slice(2)], env).catch(() => {
  console.error("Could not start the application. Verify the database configuration.");
  process.exitCode = 1;
});
