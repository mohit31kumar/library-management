import assert from "node:assert/strict";
import test from "node:test";
import { getTableColumns, getTableName } from "drizzle-orm";
import { faculty, legacyPasswords, logs, students, libraryOperatingHours, libraryCleanupRuns } from "../src/server/db/schema";
import {
  legacySchemaContract,
  verifySchemaMetadata,
  type SchemaColumnInfo,
  type SchemaTableInfo,
} from "../src/server/db/schema-contract";

function fixture() {
  const columns: SchemaColumnInfo[] = [];
  const tables: SchemaTableInfo[] = [];
  for (const [name, table] of Object.entries(legacySchemaContract)) {
    tables.push({ TABLE_NAME: name, TABLE_COLLATION: table.collation });
    for (const [columnName, spec] of Object.entries(table.columns)) {
      columns.push({
        TABLE_NAME: name,
        COLUMN_NAME: columnName,
        DATA_TYPE: spec.type,
        CHARACTER_MAXIMUM_LENGTH: spec.length ?? null,
        IS_NULLABLE: spec.nullable ? "YES" : "NO",
        COLUMN_KEY: spec.primary ? "PRI" : "",
        EXTRA: spec.autoIncrement ? "auto_increment" : "",
        COLUMN_TYPE: spec.enumDefinition ?? spec.type,
      });
    }
  }
  return { columns, tables };
}

test("Drizzle mappings match the migrated table names and column sets", () => {
  const mappings = [students, faculty, logs, legacyPasswords, libraryOperatingHours, libraryCleanupRuns];
  for (const mapping of mappings) {
    const name = getTableName(mapping);
    const mapped = Object.values(getTableColumns(mapping)).map((column) => column.name).sort();
    const expected = Object.keys(legacySchemaContract[name].columns).sort();
    assert.deepEqual(mapped, expected, name);
  }
});

test("known legacy DDL metadata passes without requiring a database connection", () => {
  const data = fixture();
  assert.deepEqual(verifySchemaMetadata(data.columns, data.tables), []);
});

test("schema drift is detected without inspecting personal data", () => {
  const data = fixture();
  data.columns = data.columns.filter((row) => !(row.TABLE_NAME === "logs" && row.COLUMN_NAME === "exit_time"));
  const failures = verifySchemaMetadata(data.columns, data.tables);
  assert.ok(failures.includes("Missing column: logs.exit_time"));
});

test("important role, primary key and collation mismatches are detected", () => {
  const data = fixture();
  const id = data.columns.find((row) => row.TABLE_NAME === "logs" && row.COLUMN_NAME === "id");
  assert.ok(id);
  id.COLUMN_KEY = "";
  const role = data.columns.find((row) => row.TABLE_NAME === "logs" && row.COLUMN_NAME === "role");
  assert.ok(role);
  role.COLUMN_TYPE = "enum('Other')";
  data.tables.find((row) => row.TABLE_NAME === "students")!.TABLE_COLLATION = "latin1_swedish_ci";
  const failures = verifySchemaMetadata(data.columns, data.tables);
  assert.ok(failures.some((x) => x.includes("logs.id: primary key mismatch")));
  assert.ok(failures.some((x) => x.includes("logs.role: enum mismatch")));
  assert.ok(failures.some((x) => x.includes("students: table collation mismatch")));
});

test("only the compatible optional logs.reason column is accepted", () => {
  const { columns, tables } = fixture();
  const reason = {
    TABLE_NAME: "logs", COLUMN_NAME: "reason", DATA_TYPE: "varchar",
    CHARACTER_MAXIMUM_LENGTH: 100, IS_NULLABLE: "YES", COLUMN_KEY: "",
    EXTRA: "", COLUMN_TYPE: "varchar(100)",
  };
  assert.deepEqual(verifySchemaMetadata([...columns, reason], tables), []);
  for (const change of [{ IS_NULLABLE: "NO" }, { CHARACTER_MAXIMUM_LENGTH: 50 }, { COLUMN_NAME: "other" }]) {
    const column = { ...reason, ...change };
    assert.deepEqual(verifySchemaMetadata([...columns, column], tables), [
      "Unexpected column: logs." + column.COLUMN_NAME,
    ]);
  }
});
