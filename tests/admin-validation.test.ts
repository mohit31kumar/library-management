import assert from "node:assert/strict";
import test from "node:test";
import {
  dateSchema, importHeaders, pageSchema, rangeIsSafe,
  sizeSchema, spreadsheetSafe, validateImportRecords,
} from "../src/server/admin/validation";

test("date, date range and pagination validation", () => {
  assert.equal(dateSchema.safeParse("2026-12-11").success, true);
  assert.equal(dateSchema.safeParse("2026-02-30").success, false);
  assert.equal(rangeIsSafe("2026-01-01", "2026-12-31"), true);
  assert.equal(rangeIsSafe("2027-01-01", "2026-01-01"), false);
  assert.equal(rangeIsSafe("2024-01-01", "2026-01-01"), false);
  assert.equal(rangeIsSafe("2024-01-01", "2024-12-31"), true);
  assert.equal(rangeIsSafe("2024-01-01", "2025-01-01"), false);
  assert.equal(pageSchema.parse("-9"), 1);
  assert.equal(sizeSchema.parse("1000"), 10);
});

test("student import preserves existing original header keys", () => {
  assert.deepEqual(importHeaders.students, ["full_reg_no", "name", "branch", "year"]);
  const rows = validateImportRecords("students", [
    { full_reg_no: "2026/00123", name: "Test Student", branch: "CSE", year: "2026" },
  ]);
  assert.deepEqual(rows, [{ full_reg_no: "2026/00123", name: "Test Student", branch: "CSE", year: "2026" }]);
});
test("faculty import accepts both lengths and preserves email constraints", () => {
  const rows = validateImportRecords("faculty", [
    { full_reg_no: "1234", name: "Test Faculty", email: "user@poornima.edu.in" },
    { full_reg_no: "11234", name: "New Faculty", email: "new@poornima.edu.in" },
    { full_reg_no: "21234", name: "Other Faculty", email: null },
  ]);
  assert.deepEqual(rows.map(row => row.full_reg_no), ["1234", "11234", "21234"]);
  for (const bad of ["0123", "01234", "123456", "1e4", "12A34", "1234.0"]) {
    assert.throws(() => validateImportRecords("faculty", [{ full_reg_no: bad }]), /Faculty registration/);
  }
  assert.throws(() => validateImportRecords("faculty", [{full_reg_no:"11234"}, {full_reg_no:"11234"}]), /Duplicate registration/);
  assert.throws(() => validateImportRecords("faculty", [
    { full_reg_no: "12", name: "Test Faculty", email: "user@poornima.edu.in" },
  ]));
  assert.throws(() => validateImportRecords("faculty", [
    { full_reg_no: "1234", name: "Test Faculty", email: "user@example.com" },
  ]));
});
test("duplicate registration and spreadsheet formulas cannot be imported", () => {
  assert.throws(() => validateImportRecords("students", [
    { full_reg_no: "12345", name: "Person One" },
    { full_reg_no: "12345", name: "Person Two" },
  ]));
  assert.throws(() => validateImportRecords("students", [
    { full_reg_no: "12345", name: "=HYPERLINK('bad')" },
  ]));
  assert.equal(spreadsheetSafe("=2+2"), "'=2+2");
  assert.equal(spreadsheetSafe(" +1+1"), "' +1+1");
  assert.equal(spreadsheetSafe("ordinary"), "ordinary");
  assert.equal(spreadsheetSafe(12), 12);
});
