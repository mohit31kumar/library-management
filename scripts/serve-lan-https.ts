import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import next from "next";
import { lanHosts, LAN_PORT } from "../src/server/auth/lan-policy";

async function serve() {
  const { LAN_TLS_CERT_FILE, LAN_TLS_KEY_FILE, LIBRARY_LAN_HOSTS } = process.env;
  if (!LAN_TLS_CERT_FILE || !LAN_TLS_KEY_FILE) throw new Error("Configure both LAN TLS files.");

  const hosts = new Set(lanHosts(LIBRARY_LAN_HOSTS?.split(",") ?? []).map(host => `${host}:${LAN_PORT}`));
  const server = createServer({ cert: readFileSync(LAN_TLS_CERT_FILE), key: readFileSync(LAN_TLS_KEY_FILE) });
  const hostname = "0.0.0.0";
  const app = next({ dev: false, hostname, port: LAN_PORT });
  const handle = app.getRequestHandler();
  await app.prepare();

  server.on("request", (request, response) => {
    const host = request.headers.host?.toLowerCase();
    if (!host || !hosts.has(host)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    request.headers["x-forwarded-host"] = host;
    request.headers["x-forwarded-proto"] = "https";
    request.headers["x-forwarded-port"] = String(LAN_PORT);
    delete request.headers["x-forwarded-for"];
    void handle(request, response).catch(error => {
      console.error("LAN HTTPS request failed:", error);
      if (response.headersSent) response.destroy();
      else response.writeHead(500).end("Internal Server Error");
    });
  });
  server.on("error", error => {
    console.error("LAN HTTPS server failed:", error.message);
    process.exitCode = 1;
  });
  server.listen(LAN_PORT, hostname, () => console.log(`LAN HTTPS server listening on port ${LAN_PORT}.`));
}

void serve().catch(error => {
  console.error("Could not start LAN HTTPS:", error.message);
  process.exitCode = 1;
});
