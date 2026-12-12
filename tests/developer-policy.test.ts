import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import {
  isWithinRoot, localTerminalAllowed, relativeWorkspacePath, safeFileName,
} from "../src/server/developer/policy";

test("file paths resolve only as relative workspace paths", () => {
  assert.deepEqual(relativeWorkspacePath(""), []);
  assert.deepEqual(relativeWorkspacePath("reports/2026/attendance.xlsx"), ["reports", "2026", "attendance.xlsx"]);
  assert.throws(() => relativeWorkspacePath("../secret"));
  assert.throws(() => relativeWorkspacePath("reports/../../secret"));
  assert.throws(() => relativeWorkspacePath("/etc/passwd"));
  assert.throws(() => relativeWorkspacePath("C:\\Windows\\system32"));
  assert.throws(() => relativeWorkspacePath("safe/..\\secret"));
  assert.throws(() => relativeWorkspacePath("file\u0000bad"));
});

test("root bounds reject parent and sibling escapes", () => {
  const root = path.resolve("/tmp/library-dev-root");
  assert.equal(isWithinRoot(root, root), true);
  assert.equal(isWithinRoot(root, path.join(root, "notes.txt")), true);
  assert.equal(isWithinRoot(root, path.resolve(root, "../outside.txt")), false);
  assert.equal(isWithinRoot(root, path.resolve(root, "../library-dev-root-extra/item")), false);
});

test("uploads reject unsafe filenames", () => {
  assert.equal(safeFileName("notes.txt"), "notes.txt");
  for (const filename of ["", ".", "..", "../sneaky", "nested/file", "evil\\file", "bad:name", " space.txt "]) {
    assert.throws(() => safeFileName(filename), filename);
  }
});

test("full local terminal is disabled on production and public hosts", () => {
  const base = {
    enabled: true,
    nodeEnv: "development",
    hostname: "localhost",
    origin: "http://localhost:3000",
    expectedOrigin: "http://localhost:3000",
  };
  assert.equal(localTerminalAllowed(base), true);
  assert.equal(localTerminalAllowed({ ...base, enabled: false }), false);
  assert.equal(localTerminalAllowed({ ...base, nodeEnv: "production" }), false);
  assert.equal(localTerminalAllowed({ ...base, hostname: "example.com" }), false);
  assert.equal(localTerminalAllowed({ ...base, origin: "https://evil.example" }), false);
  assert.equal(localTerminalAllowed({ ...base, expectedOrigin: "http://localhost:9000" }), false);
});
