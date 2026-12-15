import { loadEnvConfig } from "@next/env";
import { createConnection, type RowDataPacket } from "mysql2/promise";

import { getDatabaseUrl } from "../src/server/db/env";
import {
  legacySchemaContract,
  verifySchemaMetadata,
  type SchemaColumnInfo,
  type SchemaTableInfo,
} from "../src/server/db/schema-contract";

loadEnvConfig(process.cwd());

async function main() {
  const url = getDatabaseUrl();
  const connection = await createConnection({ uri: url, connectTimeout: 8000 });

  try {
    const [dbRows] = await connection.query<(RowDataPacket & { database_name: string | null })[]>(
      "SELECT DATABASE() AS database_name",
    );
    const databaseName = dbRows[0]?.database_name;
    if (!databaseName) throw new Error("No database selected in DATABASE_URL");

    const tableNames = Object.keys(legacySchemaContract);
    const placeholders = tableNames.map(() => "?").join(",");
    const [columns] = await connection.execute<(RowDataPacket & SchemaColumnInfo)[]>(
      `SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE, COLUMN_KEY, EXTRA, COLUMN_TYPE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${placeholders})`,
      [databaseName, ...tableNames],
    );
    const [tables] = await connection.execute<(RowDataPacket & SchemaTableInfo)[]>(
      `SELECT TABLE_NAME, TABLE_COLLATION FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${placeholders})`,
      [databaseName, ...tableNames],
    );
    const problems = verifySchemaMetadata(columns, tables);
    if (problems.length) {
      console.error("Database schema verification failed:");
      for (const problem of problems) console.error(" - " + problem);
      process.exitCode = 1;
    } else {
      console.log("PASS: connected, all six application tables matched the expected schema.");
      console.log("No data rows were read and no database changes were made.");
    }
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  // Do not print raw driver errors because connection strings may contain secrets.
  const name = error instanceof Error ? error.name : "UnknownError";
  console.error(`Database schema verification failed (${name}). Check URL, network, and database permissions.`);
  process.exitCode = 1;
});
