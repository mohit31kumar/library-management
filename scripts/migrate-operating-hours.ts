import { loadEnvConfig } from "@next/env";
import { createConnection, type RowDataPacket } from "mysql2/promise";
import { getDatabaseUrl } from "../src/server/db/env";
import { BASELINE_HOURS } from "../src/features/attendance/operating-hours";
loadEnvConfig(process.cwd());
async function main() {
  const destination = new URL(getDatabaseUrl());
  const migrationUrl = process.env.MIGRATION_DATABASE_URL || destination.href;
  const migration = new URL(migrationUrl);
  if (migration.protocol !== "mysql:" || migration.hostname !== destination.hostname || migration.port !== destination.port || migration.pathname !== destination.pathname) throw Error("Migration URL must target the application database.");
  const db = await createConnection({ uri: migrationUrl, connectTimeout: 8000 });
  const lock = "library-management:migrate:operating-hours:v1";
  let locked = false;
  try {
    const [rows] = await db.query<(RowDataPacket & { acquired: number })[]>("SELECT GET_LOCK(?,0) AS acquired", [lock]);
    if (rows[0]?.acquired !== 1) throw Error("Migration already running");
    locked = true;
    await db.query("CREATE TABLE IF NOT EXISTS library_operating_hours (effective_date DATE PRIMARY KEY, opening_time TIME NOT NULL, closing_time TIME NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    await db.query("INSERT IGNORE INTO library_operating_hours (effective_date,opening_time,closing_time) VALUES (?,?,?)", [BASELINE_HOURS.effectiveDate, BASELINE_HOURS.openingTime + ":00", BASELINE_HOURS.closingTime + ":00"]);
    const [columns] = await db.query<RowDataPacket[]>("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='logs' AND COLUMN_NAME='exit_source'");
    if (!columns.length) await db.query("ALTER TABLE logs ADD COLUMN exit_source ENUM('unknown','manual','closing_cleanup','startup_cleanup','administrative_correction') NOT NULL DEFAULT 'unknown'");
    await db.query("CREATE TABLE IF NOT EXISTS library_cleanup_runs (id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, trigger_type ENUM('startup','closing','manual') NOT NULL, target_date DATE NOT NULL, started_at DATETIME(3) NOT NULL, finished_at DATETIME(3) NULL, status ENUM('running','completed','failed') NOT NULL, eligible_before INT NOT NULL DEFAULT 0, closed INT NOT NULL DEFAULT 0, eligible_remaining INT NOT NULL DEFAULT 0, review_needed INT NOT NULL DEFAULT 0, INDEX cleanup_target (target_date,status,eligible_remaining)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
    console.log("Operating hours, checkout source, and cleanup history migration completed. Run npm run db:verify.");
  } finally {
    if (locked) await db.query("SELECT RELEASE_LOCK(?)",[lock]).catch(()=>undefined);
    await db.end();
  }
}
main().catch(error => { console.error("Migration failed (" + (error instanceof Error ? error.name : "UnknownError") + "). Verify backups, target and DDL permissions; rerun after correcting the issue."); process.exitCode=1; });
