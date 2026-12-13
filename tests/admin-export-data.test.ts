import test from "node:test";
import { execFileSync } from "node:child_process";

test("raw attendance exports include cross-day recorded exits, with one row per log and bounded parameters", () => {
  execFileSync(process.execPath, ["--conditions=react-server","--import","tsx","-e", `
    const assert = require("node:assert/strict");
    const {getExportRows} = require("./src/server/admin/data.ts");
    const queries=[];
    globalThis.__libraryConnectionCache={pool:{async query(sql,args){queries.push({sql,args});return [[{full_reg_no:"00123"}]]}}};
    (async()=>{
      await getExportRows("daily","2026-12-13");
      await getExportRows("range","2026-12-10","2026-12-13");
      assert.match(queries[0].sql,/entry_date = \\? OR \\(exit_date = \\? AND exit_time IS NOT NULL\\)/);
      assert.deepEqual(queries[0].args,["2026-12-13","2026-12-13",20001]);
      assert.match(queries[1].sql,/entry_date BETWEEN \\? AND \\? OR \\(exit_date BETWEEN \\? AND \\? AND exit_time IS NOT NULL\\)/);
      assert.deepEqual(queries[1].args,["2026-12-10","2026-12-13","2026-12-10","2026-12-13",20001]);
    })().catch(err=>{console.error(err);process.exitCode=1});
  `], {stdio:"pipe"});
});
