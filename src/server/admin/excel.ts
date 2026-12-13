import "server-only";
import ExcelJS from "exceljs";
import { styleSheet, workbookDate, workbookTime, workbookText } from "./workbook-style";
import { importHeaders, spreadsheetSafe, validateImportRecords, type ImportKind } from "./validation";

export async function parseImportWorkbook(kind: ImportKind, file: File) {
  if (!file.name.toLowerCase().endsWith(".xlsx") || file.size === 0 || file.size > 2 * 1024 * 1024) {
    throw new Error("Upload one .xlsx file of at most 2 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const book = new ExcelJS.Workbook();
  // ExcelJS declares a Buffer type older than Node 22; the runtime bytes are a real Node Buffer.
  await book.xlsx.load(bytes as unknown as Parameters<typeof book.xlsx.load>[0]);
  const sheet = book.worksheets[0];
  if (!sheet) throw new Error("Workbook has no worksheet.");
  const expected = importHeaders[kind];
  const actual = expected.map((_, index) => String(sheet.getRow(1).getCell(index + 1).text).trim());
  if (actual.join("|") !== expected.join("|") || sheet.getRow(1).cellCount !== expected.length) {
    throw new Error("Invalid column headers. Expected: " + expected.join(", "));
  }
  if (sheet.rowCount > 2_001) throw new Error("Import must contain at most 2000 data rows.");
  const rows: Array<Record<string, unknown>> = [];
  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber);
    const data: Record<string, unknown> = {};
    for (let index = 0; index < expected.length; index++) {
      const cell = row.getCell(index + 1);
      if (cell.type === ExcelJS.ValueType.Formula ||
        (typeof cell.value === "object" && cell.value !== null && "formula" in cell.value)) {
        throw new Error("Formulas are not allowed in imports (row " + rowNumber + ").");
      }
      const value = cell.value;
      if (value !== null && typeof value === "object") {
        throw new Error("Unsupported cell value at row " + rowNumber + ".");
      }
      // Excel may store 01234 as numeric 1234 with a zero-padding format.
      // Reject ambiguous display-only faculty IDs rather than updating 1234.
      if (kind === "faculty" && expected[index] === "full_reg_no" &&
          typeof value === "number" && /^0+$/.test(cell.numFmt ?? "") &&
          cell.numFmt.length > String(value).length) {
        throw new Error("Faculty registration cannot have leading zeros at row " + rowNumber + ".");
      }
      data[expected[index]] = value === null ? null : String(value ?? "");
    }
    if (Object.values(data).every((v) => v === null || v === "")) continue;
    rows.push(data);
  }
  return validateImportRecords(kind, rows);
}

export async function makeExportWorkbook(
  title: string,
  columns: readonly string[],
  rows: readonly Record<string, unknown>[],
): Promise<Uint8Array> {
  const book = new ExcelJS.Workbook();
  book.creator = "Library Management";
  const sheet = book.addWorksheet(title.slice(0, 31));
  sheet.addRow([...columns]);
  const dateColumns = new Set(["entry_date","exit_date"]);
  const timeColumns = new Set(["entry_time","exit_time"]);
  for (const item of rows) sheet.addRow(columns.map(name => {
    if (dateColumns.has(name)) return workbookDate(item[name]);
    if (timeColumns.has(name)) return workbookTime(item[name]);
    if (name === "full_reg_no") return item[name] == null ? null : workbookText(item[name]);
    return spreadsheetSafe(item[name]);
  }));
  styleSheet(sheet);
  columns.forEach((name,index)=>{
    if(dateColumns.has(name)){sheet.getColumn(index+1).numFmt="yyyy-mm-dd";sheet.getColumn(index+1).width=16;}
    if(timeColumns.has(name)){sheet.getColumn(index+1).numFmt="hh:mm:ss";sheet.getColumn(index+1).width=16;}
    if(name==="full_reg_no")sheet.getColumn(index+1).numFmt="@";
  });
  const bytes = await book.xlsx.writeBuffer();
  return new Uint8Array(bytes);
}
