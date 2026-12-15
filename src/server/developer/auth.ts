import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { developerAccessEnabled, developerTerminalEnabled } from "./policy";

export const DEVELOPER_COOKIE = "library_developer_http";
const DURATION_MS = 60 * 60 * 1000;

export function developerPanelEnabled() {
  return developerAccessEnabled();
}
function secret(): string {
  const key = process.env.DEVELOPER_SESSION_SECRET;
  if (!key || key.length < 32 || key.startsWith("replace-") || [process.env.SESSION_SECRET, process.env.ADMIN_SESSION_SECRET].includes(key)) throw new Error("Developer session secret is not configured.");
  return key;
}
function sign(payload: string): string {
  // Changing the configured terminal privilege requires a fresh developer sign-in.
  const scope = developerTerminalEnabled() ? "library:developer:http-terminal:v2:" : "library:developer:http-files:v2:";
  return createHmac("sha256", secret()).update(scope + payload).digest("base64url");
}
export function issueDeveloperSession(id: string): { token: string; expires: Date } {
  if (!developerPanelEnabled()) throw new Error("Developer panel disabled.");
  const expires = new Date(Date.now() + DURATION_MS);
  const body = Buffer.from(JSON.stringify({ v: 1, role: "developer", id: id.trim().toLowerCase(), exp: expires.getTime() })).toString("base64url");
  return { token: body + "." + sign(body), expires };
}
export function verifyDeveloperToken(token?: string): boolean {
  const id = process.env.DEVELOPER_LOGIN_ID?.trim().toLowerCase();
  if (!developerPanelEnabled() || !id || !token) return false;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra || body.length > 1024) return false;
  try {
    const expected = Buffer.from(sign(body));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
    const data: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!data || typeof data !== "object") return false;
    const value = data as Record<string, unknown>;
    return value.v === 1 && value.role === "developer" && value.id === id &&
      typeof value.exp === "number" && value.exp > Date.now() && value.exp <= Date.now() + DURATION_MS;
  } catch { return false; }
}
export function isDeveloper(request: NextRequest): boolean {
  return verifyDeveloperToken(request.cookies.get(DEVELOPER_COOKIE)?.value);
}
export function verifyDeveloperCredentials(id: string, password: string): boolean {
  if (!developerPanelEnabled()) throw new Error("Developer panel disabled.");
  const expectedId = process.env.DEVELOPER_LOGIN_ID?.trim().toLowerCase();
  const encoded = process.env.DEVELOPER_PASSWORD_HASH;
  secret();
  if (!expectedId || !encoded) throw new Error("Developer credentials missing.");
  const [salt, hash, extra] = encoded.split(":");
  if (extra || !/^[0-9a-f]{32}$/i.test(salt || "") || !/^[0-9a-f]{128}$/i.test(hash || "")) {
    throw new Error("Developer password hash is invalid.");
  }
  const actual = scryptSync(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hash, "hex")) && id.trim().toLowerCase() === expectedId;
}
