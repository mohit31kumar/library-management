import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import next from "next";
import { allowedHttpOrigin } from "../src/server/auth/lan-policy";
import { developerAccessEnabled, developerTerminalEnabled } from "../src/server/developer/policy";
import { httpOptions } from "./http-options";

async function serve() {
  let addresses: string[] = [];
  try {
    addresses = Object.values(networkInterfaces()).flatMap(entries =>
      (entries ?? []).filter(entry => entry.family === "IPv4" && !entry.internal).map(entry => entry.address));
  } catch {
    console.warn("Could not enumerate interfaces; automatic access is limited to loopback.");
  }
  const { dev, host, port, hosts } = httpOptions(process.argv.slice(2), process.env, addresses);
  // Runtime values are generated from this listener, not inherited from old deployment settings.
  process.env.LIBRARY_HTTP_HOSTS = hosts.join(",");
  process.env.LIBRARY_HTTP_PORT = String(port);
  const server = createServer();
  const app = next({ dev, hostname: host, port, httpServer: server });
  const handle = app.getRequestHandler();
  await app.prepare();

  server.on("request", (request, response) => {
    const origin = allowedHttpOrigin(request.headers.host, hosts, port);
    if (!origin || !request.url?.startsWith("/") || request.url.startsWith("//")) {
      response.writeHead(403, { "Cache-Control": "no-store" }).end("Forbidden");
      return;
    }
    // Next receives listener-derived metadata only; external proxy headers are not trusted.
    delete request.headers.forwarded;
    request.headers["x-forwarded-host"] = request.headers.host;
    request.headers["x-forwarded-proto"] = "http";
    request.headers["x-forwarded-port"] = String(port);
    request.headers["x-forwarded-for"] = request.socket.remoteAddress;
    void handle(request, response).catch(() => {
      console.error("HTTP request failed.");
      if (response.headersSent) response.destroy();
      else response.writeHead(500).end("Internal Server Error");
    });
  });
  // Next adds its own dev WebSocket handler. Reject foreign upgrades first.
  server.prependListener("upgrade", (request, socket) => {
    const origin = allowedHttpOrigin(request.headers.host, hosts, port);
    if (!dev || !origin || request.headers.origin !== origin) socket.destroy();
  });
  server.on("error", error => {
    console.error("HTTP listener failed:", error.message);
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log("\nLibrary HTTP server ready (trusted private network only).");
    for (const name of hosts) {
      const url = allowedHttpOrigin(name + ":" + port, hosts, port);
      console.log("  Visitor: " + url + "/");
      console.log("  Admin:   " + url + "/admin");
      if (developerAccessEnabled()) console.log("  Developer: " + url + "/developer/login");
    }
    console.log("Developer terminal: " + (developerTerminalEnabled() ? "enabled (authenticated)" : "disabled by configuration"));
    console.log("Allow inbound TCP " + port + " on the private firewall. Do not port-forward; HTTP is unencrypted.");
  });
}
void serve().catch(error => {
  console.error("Could not start HTTP server:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
