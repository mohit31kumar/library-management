import "server-only";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE = "library_admin_http";
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

function signingSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ADMIN_SESSION_SECRET must be 32+ characters");
  return secret;
}
function sign(data: string): string {
  return createHmac("sha256", signingSecret()).update("library:admin:v1:" + data).digest("base64url");
}
export function issueAdminSession(loginId: string): { token: string; expires: Date } {
  const expires = new Date(Date.now() + SESSION_DURATION_MS);
  const payload = Buffer.from(JSON.stringify({
    v: 1, scope: "admin", id: loginId.trim().toLowerCase(), exp: expires.getTime(),
  })).toString("base64url");
  return { token: payload + "." + sign(payload), expires };
}
export function validateAdminToken(token?: string): boolean {
  const expectedId = process.env.ADMIN_LOGIN_ID?.trim().toLowerCase();
  if (!token || !expectedId || !process.env.ADMIN_SESSION_SECRET) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  try {
    const provided = Buffer.from(signature);
    const expected = Buffer.from(sign(payload));
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return false;
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return false;
    const session = parsed as Record<string, unknown>;
    return session.v === 1 && session.scope === "admin" &&
      session.id === expectedId && typeof session.exp === "number" &&
      session.exp > Date.now() && session.exp <= Date.now() + SESSION_DURATION_MS;
  } catch { return false; }
}
export function isAdmin(request: NextRequest): boolean {
  return validateAdminToken(request.cookies.get(ADMIN_COOKIE)?.value);
}
export function verifyAdminCredentials(id: string, password: string): boolean {
  const expectedId = process.env.ADMIN_LOGIN_ID?.trim().toLowerCase();
  const storedHash = process.env.ADMIN_PASSWORD_HASH;
  signingSecret();
  if (!expectedId || !storedHash) throw new Error("Admin login credentials are not configured");
  const [salt, expectedHex, extra] = storedHash.split(":");
  if (extra || !/^[a-f0-9]{32}$/i.test(salt ?? "") || !/^[a-f0-9]{128}$/i.test(expectedHex ?? "")) {
    throw new Error("ADMIN_PASSWORD_HASH has invalid format");
  }
  const calculated = scryptSync(password, salt, 64);
  const saved = Buffer.from(expectedHex, "hex");
  return timingSafeEqual(calculated, saved) && id.trim().toLowerCase() === expectedId;
}
