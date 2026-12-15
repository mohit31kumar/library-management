# Local network operation

Run `./start.sh` (Linux), `start.bat` (Windows), or `npm run start:lan`
after running setup, configuring `.env.local`, and applying the [operating-hours migration](PHASE_06_ATTENDANCE_CLEANUP.md). Startup performs attendance recovery before serving the app. The shared launcher
builds Next.js and starts the production server on `0.0.0.0:3000`.

It discovers private/link-local/shared IPv4 addresses assigned to the host
and prints the kiosk and admin URLs. Access the printed URL from any device
on a reachable private network. The operating system firewall must allow
inbound TCP 3000 on the private network. Client isolation, guest Wi-Fi,
different VLANs, and VPN routing can prevent access. Restart after the
host's address changes. No public tunnel or router port forwarding is needed.

## Security boundary

The launch process sets `LIBRARY_LAN_MODE` and `LIBRARY_LAN_HOSTS` for its
child processes. Do not set these variables in the deployment environment.
LAN mode checks the actual Host header and exact HTTP browser Origin
against the discovered host addresses and port 3000; it does not trust
forwarded headers or use a wildcard origin. It does not require APP_ORIGIN.
Both localhost and the printed IPv4 addresses may be used concurrently.

Kiosk and admin session cookies remain host-only, HttpOnly and
SameSite=Strict. Only the explicitly authorized HTTP LAN login/logout
requests omit Secure for compatibility with browsers on private IPv4
addresses. Normal production HTTPS mode retains Secure cookies and its
existing APP_ORIGIN configuration. HTTP sends credentials and attendance
data unencrypted; do not expose this mode to an untrusted or public network.
A hostname allowlist is not a firewall. Configure the host firewall and use
a dedicated trusted network, or deploy with HTTPS for institutional use.

Developer pages, login, existing developer sessions, file operations and
terminal execution are disabled in LAN mode. The dedicated loopback
developer workflow remains available outside LAN mode.

## Implementation verification

- `npm run check`: 62 tests passed, TypeScript and production build passed;
  zero lint errors and 13 existing lint warnings.
- Three new regression tests cover address selection, exact origin
  validation, both portal sessions, logout, standard HTTPS cookies and
  developer isolation.
- 22 production HTTP smoke checks passed: actual Linux launcher on
  loopback, two simulated private IPv4 Host/Origin pairs using real HTTP
  over loopback, and rejection of an unknown host. Checked kiosk and admin
  page access, static assets, authentication, session validation, API
  validation, cross-origin rejection, logout and disabled developer APIs.
- Temporary test credentials were generated and removed. No live database
  was connected and no attendance records were changed.

The test environment did not expose a usable non-loopback interface, a
Windows host or a second physical client device. Confirm that the printed
LAN URL is reachable from a phone or another computer on the actual
network, sign in to both portals, and verify an authorized attendance
transaction and analytics against the configured database before rollout.
