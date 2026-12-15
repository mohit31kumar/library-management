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
LAN mode checks the actual Host header and exact browser Origin
against the discovered host addresses and port 3000; it does not trust
forwarded headers or use a wildcard origin. It does not require APP_ORIGIN.
Both localhost and the printed IPv4 addresses may be used concurrently.

Kiosk, admin, and developer session cookies remain host-only, HttpOnly and
SameSite=Strict. Only the explicitly authorized HTTP LAN login/logout
requests omit Secure for compatibility with browsers on private IPv4
addresses. Normal production HTTPS mode retains Secure cookies and its
existing APP_ORIGIN configuration. HTTP sends credentials and attendance
data unencrypted; do not expose this mode to an untrusted or public network.
A hostname allowlist is not a firewall. Configure the host firewall and use
a dedicated trusted network, or deploy with HTTPS for institutional use.

## Developer workspace

Set `DEVELOPER_PANEL_ENABLED=true` in `.env.local` and configure the dedicated
developer credentials and workspace directory. Restart the launcher and open
the printed Developer URL from any device that can reach the server. With
the default HTTP setup, the URL is `http://<host-LAN-IP>:3000/developer/login`.
Sign in with the developer account. [Developer setup](PHASE_05_DEVELOPER.md#local-setup)

## Optional LAN HTTPS

1. Use a PEM certificate and private key for the server's LAN IP address. Each
   client device must trust the certificate's issuing CA. If you also plan to
   open `localhost` or `127.0.0.1`, include those names or addresses in the certificate.
2. Set `LAN_TLS_CERT_FILE` and `LAN_TLS_KEY_FILE` in `.env.local` to the certificate
   and key paths.
3. Restart using the usual launcher and open the printed HTTPS URLs. Each
   portal uses Secure session cookies in this mode.

For a temporary test on devices you control, use the server's LAN IP in the
command below. [mkcert setup](https://github.com/FiloSottile/mkcert#readme)

```sh
mkcert -cert-file lan-cert.pem -key-file lan-key.pem 192.168.1.100 localhost 127.0.0.1
```

Keep the server key and CA key private. Use the CA certificate to establish
trust on test clients. [mkcert client trust setup](https://github.com/FiloSottile/mkcert#installing-the-ca-on-other-systems)

## Developer terminal on the LAN

Complete the developer workspace and LAN HTTPS steps above. Set
`DEVELOPER_LAN_TERMINAL_ENABLED=true` in `.env.local`. Restart with `./start.sh`
on Linux or `start.bat` on Windows. On the client, open the printed HTTPS
Developer URL, sign in again, and select **Terminal**. Test with `pwd` on
Linux or `cd` on Windows.

Commands run on the server with the application account's OS permissions.
Run the service as an unprivileged account and keep the listener on your
trusted LAN. Enabling the terminal requires a fresh developer sign-in over
HTTPS. To turn it off, set `DEVELOPER_LAN_TERMINAL_ENABLED=false` and restart.

## Implementation verification

- Regression tests cover address selection, exact origin validation, HTTP
  and HTTPS sessions and logout, authorized file operations, and terminal
  execution with a fresh HTTPS session and explicit opt-in. The tests use
  temporary credentials and files.

The test environment did not expose a usable non-loopback interface, a
Windows host or a second physical client device. Confirm that the printed
LAN URL is reachable from a phone or another computer on the actual
network, sign in to both portals, and verify an authorized attendance
transaction and analytics against the configured database before rollout.
