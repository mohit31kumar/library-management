import { isIPv4 } from "node:net";

export const LAN_PORT = 3000;

/** Only private, link-local or shared-address IPv4 interfaces are advertised. */
export function isPrivateLanAddress(address: string): boolean {
  if (!isIPv4(address)) return false;
  const [a, b] = address.split(".").map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127);
}
export function lanHosts(addresses: readonly string[]): string[] {
  return [...new Set(["localhost", "127.0.0.1", ...addresses.filter(isPrivateLanAddress)])];
}
export function parseHttpPort(value: string | undefined): number {
  if (value === undefined) return LAN_PORT;
  if (!/^\d{1,5}$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new Error("SERVER_PORT must be between 1 and 65535.");
  }
  return Number(value);
}
/** The listener sets this exact allowlist; it is not a client IP allowlist. */
export function allowedHttpOrigin(host: string | null | undefined, hosts: readonly string[], port = LAN_PORT): string | null {
  if (!host) return null;
  const lower = host.toLowerCase();
  for (const name of hosts) {
    if (name !== "localhost" && name !== "127.0.0.1" && !isPrivateLanAddress(name)) continue;
    if (lower === name + ":" + port || (port === 80 && lower === name)) {
      return "http://" + name + (port === 80 ? "" : ":" + port);
    }
  }
  return null;
}
export function matchesLanOrigin(headers: Headers, configuredHosts = "", port = LAN_PORT): boolean {
  const expected = allowedHttpOrigin(headers.get("host"), configuredHosts ? configuredHosts.split(",") : lanHosts([]), port);
  return expected !== null && headers.get("origin") === expected;
}
