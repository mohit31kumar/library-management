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

/**
 * Match the browser Origin against the actual Host header, the listener's
 * protocol and the startup interface allowlist.
 * Never permit a wildcard hostname or an arbitrary private-network address.
 */
export function matchesLanOrigin(headers: Headers, configuredHosts = "", protocol: "http" | "https" = "http"): boolean {
  const host = headers.get("host");
  const origin = headers.get("origin");
  if (!host || !origin) return false;
  return lanHosts(configuredHosts.split(",")).some(
    name => host.toLowerCase() === name + ":" + LAN_PORT &&
      origin === `${protocol}://${name}:${LAN_PORT}`,
  );
}

export function lanModeEnabled(): boolean {
  return process.env.LIBRARY_LAN_MODE === "true";
}

export function lanHttpsEnabled(): boolean {
  return lanModeEnabled() && process.env.LIBRARY_LAN_HTTPS === "true";
}
