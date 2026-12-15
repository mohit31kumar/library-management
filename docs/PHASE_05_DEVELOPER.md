# Developer workspace

The developer panel provides an independently authenticated workspace
explorer and terminal over the same private HTTP server as the kiosk and admin.
Open the printed `/developer/login` URL from a LAN device. Both explorer
and command execution are available by default after configuring credentials
and the workspace; neither depends on production/development mode.

## Configuration

- `DEVELOPER_PANEL_ENABLED=false` disables the portal and its APIs.
- `DEVELOPER_TERMINAL_ENABLED=false` disables command execution while keeping
  the file manager. Unset flags and true permit access.
- Retired `DEVELOPER_LAN_TERMINAL_ENABLED=false` is honored until removed
  from the environment, so upgrading never overrides a prior explicit denial.
- Restart after editing configuration. Changing terminal privilege invalidates
  existing developer sessions and requires a fresh sign-in.

Use a dedicated unprivileged OS process account, an existing dedicated absolute
workspace (not the source repository, home, disk root or .git), and separate
developer credentials and signing secret.

Generate a password hash with a strong unique password in Bash:

```bash
read -rs -p "Developer password: " DEVELOPER_PASSWORD_TO_HASH; echo
export DEVELOPER_PASSWORD_TO_HASH
node --import tsx scripts/generate-developer-hash.ts
unset DEVELOPER_PASSWORD_TO_HASH
```

Set `DEVELOPER_PASSWORD_HASH` to the resulting salt:hash and configure
`DEVELOPER_LOGIN_ID`, an independent random `DEVELOPER_SESSION_SECRET` (32+
characters), and `DEVELOPER_WORKSPACE_ROOT`. See [LAN access](LAN_ACCESS.md).

## Authentication and operations

- Independent signed, HttpOnly, SameSite=Strict HTTP session, one-hour expiry.
- Admin and kiosk cookies cannot authorize developer operations. Mutations
  and commands require exact matching HTTP Origin and permitted listener Host.
- Explorer supports breadcrumbs, navigation, sorting, selection, file/folder
  creation, rename, upload, download and confirmed deletion.
- Paths are checked against the workspace root; absolute paths, traversal,
  symlinks and deleting/renaming the root are blocked. Recursive deletion
  remains irreversible after confirmation. Path checks are not an isolation
  boundary against adversarial simultaneous modification by other OS processes.
- Terminal runs one real shell command at a time on the server using sh (Linux)
  or cmd (Windows). Up to six browser command-history tabs; working directory,
  output, duration and exit status are tracked. Tabs are not persistent shells.
- Commands use the existing 100-second timeout and 100 MiB output cap.
  No inherited database or session-secret environment variables are passed.
  The actual API command limit is 1,000 characters.
- Copy output has a plain-HTTP clipboard fallback; if the browser blocks
  copying, select the transcript manually.

**Important:** The shell is not sandboxed by the selected working directory.
Commands have the OS permissions of the application process; children can
outlive the direct command timeout. HTTP sends credentials, tokens and
commands unencrypted. Use only an isolated trusted LAN and never expose this
server publicly. Restrict the bind with `SERVER_HOST=127.0.0.1` if needed.

## Verification

Use synthetic credentials and an isolated temporary directory. Tests cover
role separation, HTTP sessions, configured disable flags, file CRUD, traversal,
symlinks, command working directory, and production HTTP terminal execution.
