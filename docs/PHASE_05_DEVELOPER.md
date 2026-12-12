# Phase 05 — Developer Workspace

## Updated decision
The developer panel is no longer deferred. It has been approved for
migration, including terminal functionality, with a modern responsive redesign.

## Functionality retained
The previous Flask dev_panel has login, file navigation, breadcrumbs,
upload, delete (including folders), download, and a shell command console.
All seven experiences are available in the new Next.js workspace:
- Developer login: /developer/login
- Modern file explorer and console: /developer
- Dedicated auth APIs: /api/developer/auth/login and /logout
- File listing, creation, renaming, upload, delete and download: /api/developer/files/*
- Terminal command execution: /api/developer/terminal

This is a feature-based React/Next.js implementation, not copied old HTML.

## Authentication
- No database.password or legacy plaintext password lookup.
- Developer is a separate role: DEV session cookie is independently signed
  by DEVELOPER_SESSION_SECRET, expires after one hour, HttpOnly,
  SameSite=Strict, Secure in production.
- Admin/kiosk cookies do not authorize developer endpoints.
- Login: scrypt salted hash from DEVELOPER_PASSWORD_HASH; max five
  failed attempts per 15 minutes per process. A shared limiter is needed
  before operating multiple Node.js instances.
- State-changing actions require same-origin. Set APP_ORIGIN behind a reverse
  proxy to the exact public browser origin.

## Workspace file operations
- Explicit DEVELOPER_WORKSPACE_ROOT must be an existing absolute directory.
- The application's process OS user needs appropriate permissions ONLY there.
- Rejects absolute paths and traversal; checks directory boundaries,
  symlinks, and disallows removing the root itself.
- Upload: 5 MB maximum per file, no overwriting. Download: 15 MB maximum.
- Create an empty file or folder; rename files/folders in place. Root rename is
  blocked, and conflicting names are rejected. Operations are serialized within
  a server process, not across external processes.
- Explorer: expandable directory tree, navigation history, parent/breadcrumb
  navigation, per-directory search, sortable metadata, selection, row actions,
  multiple uploads, and explicit destructive confirmation.
- Delete: irreversible, requires UI confirmation. It may recursively delete
  all contents of a selected folder.
- Listing: first 1000 entries per directory; symbolic links are blocked.
- As with most pathname checks, concurrent adversarial local filesystem
  mutation could produce time-of-check/time-of-use races. This is not a
  multi-tenant or hostile-host filesystem isolation boundary.

## Terminal design — real shell, locally enabled only
The Flask version ran arbitrary commands via shell=True on a listening
0.0.0.0 service and authenticated with a forgeable static cookie. That was
an unsafe remote-code-execution endpoint.

The Next.js terminal DOES execute real OS commands with a shell (sh on
Linux, cmd on Windows) and captures stdout/stderr and exit codes. It preserves
the old single-command execution flow, with history in the browser, but adds
hard deployment restrictions:

- DEVELOPER_TERMINAL_ENABLED must be true.
- NODE_ENV=production always blocks command execution.
- The browser request URL and Origin must both be localhost/loopback.
- Independent developer session and same-origin checks required.
- Commands have an 8-second timeout, 4 MiB combined output cap, and 1000-character
  maximum. Secrets are NOT inherited into the command's environment.
- Each command starts in the selected tab's validated workspace directory
  (root by default). Use the explorer folder or return to root. cd does not
  persist between commands, matching the request-per-command behavior.
- Up to six independent browser tabs, each with its own input, recent command
  history, directory and transcript. Commands execute one at a time in the UI.
  Output can be copied or cleared; auto-scroll can be toggled. Pending commands
  display running state and completed commands show the exit code and elapsed time.
- These tabs are command histories, not persistent shells or PTYs. They do not
  survive a browser refresh. A Stop/Kill control is intentionally absent because
  the bounded one-shot runner cannot reliably terminate all descendants.

IMPORTANT: A shell with cwd inside a workspace is NOT a sandbox. Commands
can access other files and start subprocesses. The timeout applies to the
direct shell and is not a containment guarantee for subprocess descendants.
Only enable on a machine you personally control. Run as an unprivileged
OS user with minimal filesystem permissions and bind Next.js to loopback:

  npm run dev -- --hostname 127.0.0.1

For remote/production terminal access, a separate hardened container or
VM command broker would be necessary, with stronger resource limits and
authorization. This phase does NOT provide that.

## Local setup
1. Prepare an empty developer workspace that is NOT the repository root:
   mkdir -p /home/you/library-workspace
2. Run npm install and copy .env.example to .env.local.
3. Set DEVELOPER_PANEL_ENABLED=true, DEVELOPER_LOGIN_ID and an independent
   DEVELOPER_SESSION_SECRET of at least 32 random characters.
4. Generate the developer password hash without passing it as a CLI argument:
   read -rs DEVELOPER_PASSWORD_TO_HASH
   export DEVELOPER_PASSWORD_TO_HASH
   npm run developer:hash
   unset DEVELOPER_PASSWORD_TO_HASH
   Copy the salt:hash output into DEVELOPER_PASSWORD_HASH.
5. Set DEVELOPER_WORKSPACE_ROOT to the absolute path of the workspace.
6. For the real terminal *locally only*, set DEVELOPER_TERMINAL_ENABLED=true.
   Keep it false on deployments, and always start the dev server bound
   to loopback with the command above.
7. Open http://127.0.0.1:3000/developer/login, login and test safely:
   - browse nested folders and breadcrumbs
   - upload new file, download it, delete file/folder
   - terminal commands such as pwd, ls, git --version (on Linux)
   - invalid password and unauthorized API requests
   - path traversal and symlink attempts
   - confirm terminal is forbidden in production and with remote Origin

## Verification boundaries
- Offline tests validate path and terminal execution policy.
- Automated tests use an isolated temporary directory and verify create, rename,
  collisions, traversal, symlink blocking, upload/download/delete, timestamps,
  local command working directories, and production terminal rejection.
- GitHub Actions compiles the UI and routes without live database connectivity.
- Local authenticated HTTP and Chromium smoke checks use only temporary test
  files and local credentials; they cover the redesigned explorer and terminal,
  not production deployment.
- The student page UI/files, admin module, original dev_panel Flask and main
  branch remain unchanged.

## Rollback
Remove or unset DEVELOPER_PANEL_ENABLED to make the new developer UI
inaccessible immediately; unset DEVELOPER_TERMINAL_ENABLED to disable commands.
No DB schema changes were made. Original Flask code remains on main.
