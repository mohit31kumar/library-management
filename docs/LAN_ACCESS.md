# Private HTTP network operation

This application is self-hosted on a private, trusted LAN only. There is one
HTTP listener for development and production. No certificate, TLS server,
public hostname, reverse proxy or separate transport mode is required.

1. Run setup, configure `.env.local` and apply the [operating-hours migration](PHASE_06_ATTENDANCE_CLEANUP.md).
2. Start with `./start.sh` (Linux), `start.bat` (Windows), or `npm run start:lan`.
   The launcher builds the app, performs startup attendance recovery and then
   starts the HTTP listener. `npm start` uses an existing production build;
   `npm run dev` uses the same HTTP listener and cleanup supervisor.
3. Open a printed local IP on a second device. For example:
   - Visitor: `http://192.168.1.100:3000/`
   - Admin: `http://192.168.1.100:3000/admin`
   - Developer: `http://192.168.1.100:3000/developer/login`

The default bind is `SERVER_HOST=0.0.0.0`, port `SERVER_PORT=3000`.
Explicitly configure a private IPv4 bind or `127.0.0.1` to limit the
listener, and change the port if needed. npm commands also accept
`-- --hostname 127.0.0.1 --port 3100`. The server prints its own assigned
eligible private IPv4 addresses, not client addresses. Restart if the host
IP changes. Allow the configured port on the private-network firewall;
client isolation or VLAN rules may prevent another device from connecting.

## Developer workspace

The workspace and terminal are available over HTTP on the LAN by default.
Supply distinct developer credentials and an existing absolute workspace:

```dotenv
DEVELOPER_PANEL_ENABLED=true
DEVELOPER_TERMINAL_ENABLED=true
DEVELOPER_LOGIN_ID=library-developer
DEVELOPER_PASSWORD_HASH=<salt:hash>
DEVELOPER_SESSION_SECRET=<independent random 32+ character secret>
DEVELOPER_WORKSPACE_ROOT=<absolute existing directory>
```

Generate a salted password hash using the [developer setup guide](PHASE_05_DEVELOPER.md).
Set `DEVELOPER_PANEL_ENABLED=false` to disable the entire developer portal;
set `DEVELOPER_TERMINAL_ENABLED=false` to retain file management without
command execution. Restart and sign in again after a privilege change.
Missing developer credentials do not grant unauthenticated access.

## Upgrading from the old server

Remove `LAN_TLS_CERT_FILE`, `LAN_TLS_KEY_FILE`, `APP_ORIGIN`, and old
launcher-managed `LIBRARY_LAN_*` settings from `.env.local`; they are no
longer used. A previously explicit `DEVELOPER_LAN_TERMINAL_ENABLED=false`
continues to disable execution as a migration safeguard. Remove that retired
variable when adopting the unified `DEVELOPER_TERMINAL_ENABLED` setting.
Update any existing explicit false flags if you intend to enable both tools.

All portals use fresh HTTP-specific cookie names so previous Secure cookies
do not interfere with logins. Sign in again after the upgrade; passwords
and independent session secret values do not need to change.

## Security boundary

The HTTP listener checks the actual Host against its discovered private
addresses and port for all requests. State-changing browser requests
require an exact matching HTTP Origin. Client-supplied forwarded headers
are not trusted. Signed role-specific cookies remain host-only, HttpOnly,
SameSite=Strict with existing expiration limits, but intentionally omit
Secure for HTTP.

HTTP does **not encrypt** login credentials, session tokens, commands,
files or attendance data. Use a trusted isolated LAN, strong unique
credentials, an unprivileged OS service account, a dedicated workspace,
and a private-network firewall. Never port-forward or publish this service.
The file manager enforces workspace paths; a shell runs with the server OS
user's access and is not a filesystem sandbox.

The application's managed startup and closing jobs remain unchanged.

## Verification

The HTTP-only server redesign passed `npm run check` (63 automated tests,
TypeScript, production build and ESLint with zero errors and 13 existing
warnings). Linux launcher shell syntax and Git whitespace checks passed.

Production smoke testing used a synthetic database, an isolated temporary
developer workspace, and loopback HTTP requests with simulated private IPv4
Host/Origin pairs. All ten smoke-test groups passed:

- Linux launcher, HTTP listener and startup cleanup.
- Host allowlist enforcement and access from a second private address.
- Kiosk HTML and production static assets.
- Independent kiosk, admin and developer logins and pages.
- Role isolation and rejection of cross-origin terminal requests.
- Authenticated file creation and directory listing.
- Authenticated production terminal command execution.
- HTTP logout.
- Explicit terminal disable while retaining file management.
- Explicit developer-panel disable.

Live database connectivity, Windows launcher execution, physical second-device
connectivity, and hydrated browser interaction remain deployment acceptance
checks. No database schema or attendance records were changed by these tests.
