import { startManagedServer } from "./managed-server";
const args = process.argv.slice(2);
if (args[0] !== "dev" && args[0] !== "start") { console.error("Expected dev or start."); process.exitCode = 1; }
else void startManagedServer(args, { ...process.env, NODE_ENV: args[0] === "dev" ? "development" : "production" }).catch(() => { console.error("Could not start the application. Verify the database configuration."); process.exitCode = 1; });
