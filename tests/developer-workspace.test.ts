import test from "node:test";
import { execFileSync } from "node:child_process";

test("workspace file operations preserve root boundaries and existing files", () => {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e", `
    const assert = require("node:assert/strict");
    const fs = require("node:fs/promises");
    const os = require("node:os");
    const path = require("node:path");
    const w = require("./src/server/developer/workspace.ts");
    const terminal = require("./src/server/developer/terminal.ts");
    (async () => {
      const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "library-workspace-"));
      const root = path.join(tmp, "root");
      try {
        await fs.mkdir(root);
        process.env.DEVELOPER_PANEL_ENABLED = "true";
        delete process.env.DEVELOPER_LAN_TERMINAL_ENABLED;
        process.env.DEVELOPER_WORKSPACE_ROOT = root;
        await w.createWorkspaceItem("", "reports", "folder");
        await w.createWorkspaceItem("reports", "notes.txt", "file");
        await w.uploadWorkspaceFile("reports", new File(["content"], "upload.txt"));
        await assert.rejects(w.createWorkspaceItem("reports", "upload.txt", "file"));
        await assert.rejects(w.renameWorkspaceItem("reports/notes.txt", "upload.txt"));
        assert.equal((await w.downloadWorkspaceFile("reports/upload.txt")).data.toString(), "content");
        await w.renameWorkspaceItem("reports/notes.txt", "renamed.txt");
        const listing = await w.listWorkspace("reports");
        assert.equal(listing.entries.length, 2);
        assert.ok(listing.entries.every(e => Number.isFinite(Date.parse(e.modifiedAt))));
        await w.renameWorkspaceItem("reports", "archive");
        assert.equal((await w.listWorkspace("archive")).entries.length, 2);
        await assert.rejects(w.renameWorkspaceItem("", "outside"));
        await assert.rejects(w.createWorkspaceItem("../", "escaped", "file"));
        await assert.rejects(w.renameWorkspaceItem("archive", "../escaped"));
        await fs.symlink(tmp, path.join(root, "link"), "dir");
        await assert.rejects(w.createWorkspaceItem("link", "escaped", "file"));
        await assert.rejects(w.renameWorkspaceItem("link", "other"));
        await assert.rejects(w.getWorkspaceDirectory("link"));
        assert.equal(await w.getWorkspaceDirectory("archive"), path.join(root, "archive"));
        process.env.DEVELOPER_TERMINAL_ENABLED = "true";
        process.env.NODE_ENV = "development";
        const command = await terminal.runLocalCommand(process.platform === "win32" ? "cd" : "pwd", "archive");
        assert.equal(command.success, true);
        assert.equal(command.return_code, 0);
        assert.equal(command.output.trim(), path.join(root, "archive"));
        await assert.rejects(terminal.runLocalCommand("pwd", "../"));
        await assert.rejects(terminal.runLocalCommand("pwd", "link"));
        process.env.NODE_ENV = "production";
        assert.equal((await terminal.runLocalCommand(process.platform === "win32" ? "cd" : "pwd", "archive")).success,true);
        process.env.DEVELOPER_TERMINAL_ENABLED = "false";
        await assert.rejects(terminal.runLocalCommand("pwd", "archive"),/disabled/i);
        await w.deleteWorkspaceItem("archive");
        assert.equal((await w.listWorkspace("")).entries.length, 1);
      } finally { await fs.rm(tmp, { recursive: true, force: true }); }
    })().catch(e => { console.error(e); process.exitCode = 1; });
  `], { stdio: "pipe" });
});
