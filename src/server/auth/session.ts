import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { lanHttpsEnabled, lanModeEnabled, matchesLanOrigin } from "./lan-policy";
import { endOfIndiaDay } from "@/features/attendance/time";

export const KIOSK_COOKIE = "library_kiosk";
const SESSION_VERSION = 1;

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must have at least 32 characters");
  return value;
}
function mac(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}
export function createSession(loginId: string): { token: string; expiresAt: Date } {
  const expires = endOfIndiaDay();
  const payload = Buffer.from(JSON.stringify({
    v: SESSION_VERSION, id: loginId.toLowerCase(), exp: expires,
  })).toString("base64url");
  return { token: payload + "." + mac(payload), expiresAt: new Date(expires) };
}

export function isAuthenticated(request: NextRequest): boolean {
  const token = request.cookies.get(KIOSK_COOKIE)?.value;
  const expectedId = process.env.KIOSK_LOGIN_ID?.trim().toLowerCase();
  if (!token || !expectedId || !process.env.SESSION_SECRET) return false;
  const [payload, signature, rest] = token.split(".");
  if (!payload || !signature || rest) return false;
  try {
    const expected = Buffer.from(mac(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return false;
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return false;
    const value = parsed as Record<string, unknown>;
    return value.v === SESSION_VERSION &&
      value.id === expectedId &&
      typeof value.exp === "number" &&
      value.exp > Date.now() &&
      value.exp <= endOfIndiaDay() &&
      value.exp > Date.now() - 1000;
  } catch {
    return false;
  }
}

export function verifyKioskCredentials(id: string, password: string): boolean {
  const loginId = process.env.KIOSK_LOGIN_ID?.trim().toLowerCase();
  const encoded = process.env.KIOSK_PASSWORD_HASH;
  if (!loginId || !encoded || !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("Kiosk credentials/session secret are not configured");
  }
  const [salt, expectedHex, extra] = encoded.split(":");
  if (!salt || !expectedHex || extra || !/^[a-f0-9]{32}$/i.test(salt) ||
    !/^[a-f0-9]{128}$/i.test(expectedHex)) {
    throw new Error("KIOSK_PASSWORD_HASH is invalid");
  }
  const computed = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  const matches = timingSafeEqual(expected, computed);
  return id.trim().toLowerCase() === loginId && matches;
}

export function sameOrigin(request: NextRequest): boolean {
  if (lanModeEnabled()) {
    return matchesLanOrigin(request.headers, process.env.LIBRARY_LAN_HOSTS, lanHttpsEnabled() ? "https" : "http");
  }
  const origin = request.headers.get("origin");
  const configuredOrigin = process.env.APP_ORIGIN;
  const expected = configuredOrigin || new URL(request.url).origin;
  return origin === expected;
}

/** Only an authorized direct HTTP LAN origin may use a non-Secure production cookie. */
export function secureSessionCookie(request: NextRequest): boolean {
  return process.env.NODE_ENV === "production" &&
    !(lanModeEnabled() && !lanHttpsEnabled() && matchesLanOrigin(request.headers, process.env.LIBRARY_LAN_HOSTS));
}
