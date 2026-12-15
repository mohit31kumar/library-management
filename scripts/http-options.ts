import { parseArgs } from "node:util";
import { isPrivateLanAddress, lanHosts, parseHttpPort } from "../src/server/auth/lan-policy";

/** The same HTTP options are used for production and development. */
export function httpOptions(args: string[], env: Readonly<Record<string, string | undefined>>, addresses: readonly string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    hostname: { type: "string", short: "H" },
    port: { type: "string", short: "p" },
  } });
  const mode = positionals[0];
  if (positionals.length !== 1 || (mode !== "dev" && mode !== "start")) throw Error("Expected dev or start.");
  const host = values.hostname ?? env.SERVER_HOST ?? "0.0.0.0";
  const port = parseHttpPort(values.port ?? env.SERVER_PORT);
  if (host !== "0.0.0.0" && host !== "127.0.0.1" && !isPrivateLanAddress(host)) {
    throw Error("SERVER_HOST must be 0.0.0.0, 127.0.0.1 or a private IPv4 address.");
  }
  const hosts = host === "0.0.0.0" ? lanHosts(addresses) :
    host === "127.0.0.1" ? ["localhost", "127.0.0.1"] : [host];
  return { dev: mode === "dev", host, port, hosts };
}
