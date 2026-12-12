import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { historyPredicate } from "../src/server/admin/history-query";

test("faculty history predicates use only exact identity and role", () => {
  for (const code of ["1234", "11234", "21234"]) {
    assert.deepEqual(historyPredicate(code, "Faculty"), {
      where: "((role = 'Faculty' AND full_reg_no = ?))", args: [code],
    });
  }
  assert.equal(historyPredicate("01234", "Faculty").where, "1 = 0");
  assert.equal(historyPredicate("123456", "Faculty").where, "1 = 0");
  assert.deepEqual(historyPredicate("01234", "Student"), {
    where: "((role = 'Student' AND RIGHT(full_reg_no, 5) = ?))", args: ["01234"],
  });
  assert.deepEqual(historyPredicate("2026/12345", "Student"), {
    where: "((role = 'Student' AND full_reg_no = ?))", args: ["2026/12345"],
  });
  const all = historyPredicate("11234", "All");
  assert.match(all.where, /role = 'Student' AND RIGHT\(full_reg_no, 5\)/);
  assert.match(all.where, /role = 'Faculty' AND full_reg_no = \?/);
  assert.match(all.where, /role IS NULL.*full_reg_no = \?/);
  assert.deepEqual(all.args, ["11234", "11234", "11234"]);
  assert.doesNotMatch(all.where, /RIGHT\(full_reg_no, 4\)/);
});

test("real mixed faculty workbook round-trips; exact upserts retain both IDs", () => {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e", `
    const assert = require("node:assert/strict");
    const ExcelJS = require("exceljs");
    const { parseImportWorkbook, makeExportWorkbook } = require("./src/server/admin/excel.ts");
    const { upsertPeople, getUserHistory } = require("./src/server/admin/data.ts");
    const headers = ["full_reg_no","name","email"];
    const rows = [{full_reg_no:1234,name:"Old",email:null},{full_reg_no:11234,name:"New",email:"new@poornima.edu.in"},{full_reg_no:21234,name:"Other",email:null}];
    const file = bytes => new File([bytes], "faculty.xlsx");
    const book = async value => {
      const b = new ExcelJS.Workbook(), s = b.addWorksheet("Faculty");
      s.addRow(headers); s.addRow([value,"Test",null]);
      return {b,s};
    };
    (async () => {
      const imported = await parseImportWorkbook("faculty", file(await makeExportWorkbook("Faculty", headers, rows)));
      assert.deepEqual(imported.map(r => r.full_reg_no), ["1234","11234","21234"]);
      for (const value of ["01234", "123456", {formula:"10000+1",result:10001}]) {
        const {b} = await book(value);
        await assert.rejects(parseImportWorkbook("faculty", file(await b.xlsx.writeBuffer())));
      }
      const {b,s} = await book(1234);
      s.getCell("A2").numFmt = "00000";
      await assert.rejects(parseImportWorkbook("faculty", file(await b.xlsx.writeBuffer())), /leading zeros/);
      const records = new Map([[1234,{name:"Old existing"}]]);
      let commits = 0;
      const pool = { 
        async getConnection() { return this; },
        async beginTransaction() {},
        async commit() { commits++; },
        async rollback() {},
        release() {},
        async execute(sql,args) {
          assert.match(sql,/INSERT INTO faculty/);
          assert.match(sql,/ON DUPLICATE KEY UPDATE/);
          assert.equal(typeof args[0],"number");
          records.set(args[0],{name:args[1],email:args[2]});
          return [{affectedRows:1}];
        },
        async query(sql,args) {
          assert.match(sql,/role = 'Faculty' AND full_reg_no = \\?/);
          assert.doesNotMatch(sql,/RIGHT\\(full_reg_no, 4\\)/);
          assert.equal(args[0],"1234");
          return [sql.includes("COUNT(*)") ? [{value:1}] : [{id:1,full_reg_no:"1234",role:"Faculty"}]];
        }
      };
      globalThis.__libraryConnectionCache = {pool};
      assert.equal(await upsertPeople("faculty",imported),3);
      assert.deepEqual([...records.keys()], [1234,11234,21234]);
      assert.equal(commits,1);
      await assert.rejects(upsertPeople("faculty", [{full_reg_no:"01234",name:"Wrong person",email:null}]));
      assert.equal(records.get(1234).name,"Old");
      assert.equal(commits,1);
      const result = await getUserHistory("1234", 1, 10, "Faculty");
      assert.equal(result.total,1);
      assert.equal(result.items[0].full_reg_no,"1234");
    })().catch(e=>{console.error(e);process.exitCode=1});
  `],{stdio:"pipe"});
});
