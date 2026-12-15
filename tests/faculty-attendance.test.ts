import test from "node:test";
import { execFileSync } from "node:child_process";

// Exercise real server functions with a synthetic mysql2 connection, never a
// production database. Assertions verify query scope as well as state changes.
test("faculty and student attendance are independent, exact and transactional", () => {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e", `
    const assert = require("node:assert/strict");
    const { checkVisitor, getVisitorStatus, getLiveStats, getInsideVisitors } = require("./src/server/attendance/operations.ts");
    const clock = () => ({ date: "2026-12-12", time: "10:00:00", hour: 10, isoDay: "2026-12-12" });
    const faculty = [1234, 11234, 21234].map(full_reg_no => ({full_reg_no, name: "Faculty " + full_reg_no}));
    const students = [{full_reg_no: "11234", name: "Student 11234"}, {full_reg_no: "2026/12345", name: "Student 12345"}];
    let logs = [], next = 1, locks = 0, commits = 0, rollbacks = 0, releases = 0;
    const open = () => logs.filter(l => l.exit_date === null);
    const connection = {
      async beginTransaction() {},
      async commit() { commits++; },
      async rollback() { rollbacks++; },
      release() { releases++; },
      async query(sql, args) {
        if (sql.includes("FROM library_operating_hours")) return [[{effectiveDate:"1000-01-01",openingTime:"07:00",closingTime:"23:00"}]];
        if (sql.includes("FROM faculty")) {
          assert.match(sql, /WHERE full_reg_no = \\?/);
          assert.equal(typeof args[0], "number");
          if (sql.endsWith("FOR UPDATE")) locks++;
          return [faculty.filter(f => f.full_reg_no === args[0])];
        }
        if (sql.includes("FROM students")) {
          assert.match(sql, /WHERE full_reg_no LIKE \\?/);
          if (sql.endsWith("FOR UPDATE")) locks++;
          return [students.filter(s => s.full_reg_no.endsWith(args[0].slice(1)))];
        }
        if (sql.startsWith("SELECT id, role FROM logs")) {
          assert.match(sql, /full_reg_no = \\? AND \\(role = \\? OR role IS NULL OR role NOT IN/);
          assert.equal(args.length, 2);
          return [open().filter(l => l.full_reg_no === args[0] && (l.role === args[1] || !["Student","Faculty"].includes(l.role))).slice(0,2)];
        }
        if (sql.includes("COUNT(DISTINCT")) {
          assert.match(sql, /COUNT\\(DISTINCT COALESCE\\(role, 'Unknown'\\), full_reg_no\\)/);
          return [[{value: new Set(logs.map(l => l.role + ":" + l.full_reg_no)).size}]];
        }
        if (sql.includes("COUNT(*)")) return [[{value: sql.includes("exit_date IS NULL") ? open().length : logs.length}]];
        if (sql.includes("HOUR(entry_time)")) return [[{hour: 10}]];
        if (sql.includes("SELECT full_reg_no, name, role FROM logs")) return [open()];
        throw Error("Unexpected query " + sql);
      },
      async execute(sql, args) {
        if (sql.startsWith("INSERT INTO logs")) {
          logs.push({ id: next++, full_reg_no: args[0], name: args[1], role: args[7], exit_date: null });
          return [{affectedRows: 1}];
        }
        assert.match(sql, /WHERE id = \\? AND full_reg_no = \\? AND role = \\? AND exit_date IS NULL/);
        const l = open().find(l => l.id === args[2] && l.full_reg_no === args[3] && l.role === args[4]);
        if (!l) return [{affectedRows: 0}];
        l.exit_date = args[0];
        return [{affectedRows: 1}];
      }
    };
    globalThis.__libraryConnectionCache = { pool: { getConnection: async () => connection, query: connection.query.bind(connection) } };
    const f = code => ({role: "Faculty", code});
    const s = code => ({role: "Student", code});
    (async () => {
      for (const code of ["1234", "11234", "21234"]) {
        assert.equal((await getVisitorStatus(f(code))).user_inside, false);
        assert.equal((await checkVisitor(f(code), clock)).action, "entry");
      }
      assert.equal((await getVisitorStatus(s("11234"))).user_inside, false);
      assert.equal((await checkVisitor(s("11234"), clock)).action, "entry");
      assert.equal((await getLiveStats()).unique_visitors_today, 4);
      assert.deepEqual((await getInsideVisitors()).map(l => l.code), ["1234", "11234", "21234", "11234"]);
      assert.equal((await checkVisitor(f("11234"), clock)).action, "exit");
      assert.equal((await getVisitorStatus(s("11234"))).user_inside, true);
      assert.equal((await getVisitorStatus(f("1234"))).user_inside, true);
      assert.equal((await checkVisitor(s("11234"), clock)).action, "exit");
      assert.equal((await checkVisitor(f("1234"), clock)).action, "exit");
      assert.equal((await checkVisitor(f("21234"), clock)).action, "exit");
      assert.equal(open().length, 0);
      assert.equal((await getVisitorStatus(f("9999"))).success, false);
      assert.equal((await getVisitorStatus(f("01234"))).success, false);
      assert.equal((await checkVisitor(f("01234"), clock)).success, false);
      assert.equal(open().length, 0);
      logs.push({id:next++, role:null, full_reg_no:"1234", exit_date:null});
      assert.equal((await getVisitorStatus(f("1234"))).success, false);
      assert.equal((await checkVisitor(f("1234"), clock)).success, false);
      assert.equal(open().length, 1);
      logs = [];
      logs.push({id:next++, role:"Faculty", full_reg_no:"1234", exit_date:null}, {id:next++, role:"Faculty", full_reg_no:"1234", exit_date:null});
      assert.equal((await getVisitorStatus(f("1234"))).success, false);
      assert.equal((await checkVisitor(f("1234"), clock)).success, false);
      assert.equal(open().length, 2);
      assert.equal(commits, 8);
      assert.equal(rollbacks, 3);
      assert.equal(locks, 10);
      assert.ok(releases > commits);
    })().catch(e => { console.error(e); process.exitCode = 1; });
  `], { stdio: "pipe" });
});
