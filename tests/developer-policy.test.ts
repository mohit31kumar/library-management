import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import {
  isWithinRoot, developerAccessEnabled, developerTerminalEnabled, relativeWorkspacePath, safeFileName,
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

test("developer access defaults to enabled but respects explicit environment restrictions", () => {
  const keys = ["DEVELOPER_PANEL_ENABLED", "DEVELOPER_TERMINAL_ENABLED", "DEVELOPER_LAN_TERMINAL_ENABLED"] as const;
  const previous = keys.map(key => process.env[key]);
  try {
    keys.forEach(key => delete process.env[key]);
    assert.equal(developerAccessEnabled(), true);
    assert.equal(developerTerminalEnabled(), true);
    process.env.DEVELOPER_TERMINAL_ENABLED = "false";
    assert.equal(developerAccessEnabled(), true);
    assert.equal(developerTerminalEnabled(), false);
    process.env.DEVELOPER_TERMINAL_ENABLED = "true";
    process.env.DEVELOPER_LAN_TERMINAL_ENABLED = "false";
    assert.equal(developerTerminalEnabled(), false);
    delete process.env.DEVELOPER_LAN_TERMINAL_ENABLED;
    assert.equal(developerTerminalEnabled(), true);
    process.env.DEVELOPER_PANEL_ENABLED = "false";
    assert.equal(developerAccessEnabled(), false);
    assert.equal(developerTerminalEnabled(), false);
  } finally {
    keys.forEach((key,i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
  }
});
