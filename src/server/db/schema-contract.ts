/**
 * Expected DDL metadata extracted from database/lib_main.sql.
 * Never put INSERT rows or real person data in tests or fixtures.
 */
export type ExpectedColumn = {
  type: "int" | "varchar" | "date" | "time" | "datetime" | "enum";
  length?: number;
  nullable?: boolean;
  primary?: boolean;
  autoIncrement?: boolean;
  enumDefinition?: string;
};
export type ExpectedTable = {
  collation: string;
  columns: Record<string, ExpectedColumn>;
};

export const legacySchemaContract: Record<string, ExpectedTable> = {
  students: {
    collation: "utf8mb4_general_ci",
    columns: {
      full_reg_no: { type: "varchar", length: 20, primary: true },
      name: { type: "varchar", length: 100, nullable: true },
      branch: { type: "varchar", length: 50, nullable: true },
      year: { type: "varchar", length: 20, nullable: true },
    },
  },
  faculty: {
    collation: "latin1_swedish_ci",
    columns: {
      full_reg_no: { type: "int", primary: true },
      name: { type: "varchar", length: 250, nullable: true },
      email: { type: "varchar", length: 255, nullable: true },
    },
  },
  logs: {
    collation: "latin1_swedish_ci",
    columns: {
      id: { type: "int", primary: true, autoIncrement: true },
      full_reg_no: { type: "varchar", length: 20 },
      name: { type: "varchar", length: 100, nullable: true },
      branch: { type: "varchar", length: 50, nullable: true },
      year: { type: "varchar", length: 20, nullable: true },
      email: { type: "varchar", length: 100, nullable: true },
      entry_date: { type: "date", nullable: true },
      entry_time: { type: "time", nullable: true },
      exit_date: { type: "date", nullable: true },
      exit_time: { type: "time", nullable: true },
      role: { type: "enum", nullable: true, enumDefinition: "enum('Student','Faculty')" },
      exit_source: { type:"enum", enumDefinition:"enum('unknown','manual','closing_cleanup','startup_cleanup','administrative_correction')" },
    },
  },
  library_operating_hours: { collation:"utf8mb4_general_ci", columns: {
    effective_date: { type:"date", primary:true }, opening_time:{type:"time"}, closing_time:{type:"time"},
  }},
  library_cleanup_runs: { collation:"utf8mb4_general_ci", columns:{
    id:{type:"int",primary:true,autoIncrement:true},
    trigger_type:{type:"enum",enumDefinition:"enum('startup','closing','manual')"},
    target_date:{type:"date"}, started_at:{type:"datetime"}, finished_at:{type:"datetime",nullable:true},
    status:{type:"enum",enumDefinition:"enum('running','completed','failed')"},
    eligible_before:{type:"int"}, closed:{type:"int"}, eligible_remaining:{type:"int"}, review_needed:{type:"int"},
  }},
  password: {
    collation: "latin1_swedish_ci",
    columns: {
      id: { type: "varchar", length: 30, primary: true },
      pass: { type: "varchar", length: 30 },
    },
  },
};

export type SchemaColumnInfo = {
  TABLE_NAME: string;
  COLUMN_NAME: string;
  DATA_TYPE: string;
  CHARACTER_MAXIMUM_LENGTH: number | string | null;
  IS_NULLABLE: string;
  COLUMN_KEY: string;
  EXTRA: string;
  COLUMN_TYPE: string;
};
export type SchemaTableInfo = { TABLE_NAME: string; TABLE_COLLATION: string | null };

/** Pure, testable drift detector. No SQL mutations and no access to actual rows. */
export function verifySchemaMetadata(
  columns: readonly SchemaColumnInfo[],
  tables: readonly SchemaTableInfo[],
): string[] {
  const errors: string[] = [];
  const columnMap = new Map(columns.map((row) => [row.TABLE_NAME + "." + row.COLUMN_NAME, row]));
  const tableMap = new Map(tables.map((row) => [row.TABLE_NAME, row.TABLE_COLLATION]));
  const expectedNames = new Set(Object.keys(legacySchemaContract));

  for (const [tableName, spec] of Object.entries(legacySchemaContract)) {
    const collation = tableMap.get(tableName);
    if (collation === undefined) {
      errors.push(`Missing table: ${tableName}`);
      continue;
    }
    if (collation !== spec.collation) errors.push(`${tableName}: table collation mismatch`);

    for (const [columnName, expected] of Object.entries(spec.columns)) {
      const actual = columnMap.get(tableName + "." + columnName);
      if (!actual) {
        errors.push(`Missing column: ${tableName}.${columnName}`);
        continue;
      }
      const label = tableName + "." + columnName;
      if (actual.DATA_TYPE.toLowerCase() !== expected.type) errors.push(`${label}: data type mismatch`);
      if (expected.length !== undefined && Number(actual.CHARACTER_MAXIMUM_LENGTH) !== expected.length) errors.push(`${label}: varchar length mismatch`);
      if ((actual.IS_NULLABLE === "YES") !== Boolean(expected.nullable)) errors.push(`${label}: nullability mismatch`);
      if ((actual.COLUMN_KEY === "PRI") !== Boolean(expected.primary)) errors.push(`${label}: primary key mismatch`);
      if (Boolean(actual.EXTRA.toLowerCase().includes("auto_increment")) !== Boolean(expected.autoIncrement)) errors.push(`${label}: auto-increment mismatch`);
      if (expected.enumDefinition && actual.COLUMN_TYPE.toLowerCase().replace(/\s/g, "") !== expected.enumDefinition.toLowerCase().replace(/\s/g, "")) errors.push(`${label}: enum mismatch`);
    }
  }
  for (const col of columns) {
    if (!expectedNames.has(col.TABLE_NAME)) continue;
    // Some legacy databases retain this nullable field. Attendance inserts omit it.
    if (col.TABLE_NAME === "logs" && col.COLUMN_NAME === "reason" &&
        col.DATA_TYPE === "varchar" && Number(col.CHARACTER_MAXIMUM_LENGTH) === 100 &&
        col.IS_NULLABLE === "YES" && !col.COLUMN_KEY && !col.EXTRA) continue;
    if (!legacySchemaContract[col.TABLE_NAME].columns[col.COLUMN_NAME]) {
      errors.push(`Unexpected column: ${col.TABLE_NAME}.${col.COLUMN_NAME}`);
    }
  }
  return errors;
}
