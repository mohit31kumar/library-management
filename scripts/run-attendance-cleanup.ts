import { loadEnvConfig } from "@next/env";
import { createPool } from "mysql2/promise";
import { getDatabaseUrl } from "../src/server/db/env";
import { runAttendanceCleanup } from "../src/server/attendance/cleanup-engine";

loadEnvConfig(process.cwd());

const args = process.argv.slice(2);
const immediate = args.includes("--now");
if (immediate) args.splice(args.indexOf("--now"), 1);
if (args.length > 1 || (args[0] !== undefined && args[0] !== "--apply" && args[0] !== "--dry-run")) {
  console.error("Usage: npm run attendance:cleanup -- [--now] [--dry-run | --apply]");
  process.exitCode = 2;
} else {
  const mode = args[0] === "--apply" ? "apply" : "dry-run";
  const enabled = process.env.ATTENDANCE_CLEANUP_MANUAL_ENABLED === "true";
  if (mode === "apply" && !enabled) {
    console.error("Apply refused. Set ATTENDANCE_CLEANUP_MANUAL_ENABLED=true only after reviewing the cutoff and testing dry-run.");
    process.exitCode = 2;
  } else {
    async function main() {
      const pool = createPool({
        uri: getDatabaseUrl(),
        waitForConnections: true,
        connectionLimit: 2,
        enableKeepAlive: true,
      });
      try {
        const result = await runAttendanceCleanup(pool, {
          mode, enabled, immediate,
          trigger: "manual",
        });
        if (immediate) console.log("Today only. Administrative checkout at " + result.timeIST + " IST.");
        console.log(JSON.stringify(result));
        if (result.moreBatchesNeeded) {
          console.warn("More eligible records remain. Repeat the command to continue.");
        }
        if (result.reviewNeeded) {
          console.warn("Some inconsistent or after-hours attendance rows require manual review.");
        }
      } finally {
        await pool.end();
      }
    }
    main().catch((error: unknown) => {
      // Do not echo driver errors; they can contain connection credentials.
      const name = error instanceof Error ? error.name : "UnknownError";
      console.error("Attendance cleanup failed (" + name + "). Check DB connectivity, policy and scheduling.");
      process.exitCode = 1;
    });
  }
}
