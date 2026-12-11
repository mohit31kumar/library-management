import "server-only";
// Single-process, global lockout avoids relying on untrusted forwarded IP headers.
// Requires shared rate limiting for multi-process deployments (Phase 07).
type State = { fails: number; until: number };
const bucket = globalThis as typeof globalThis & { __adminLoginFailures?: State };
export function adminLoginAllowed(): boolean {
  const current = bucket.__adminLoginFailures;
  if (!current || Date.now() > current.until) {
    bucket.__adminLoginFailures = { fails: 0, until: Date.now() + 15 * 60_000 };
    return true;
  }
  return current.fails < 5;
}
export function adminLoginFailed() {
  const current = bucket.__adminLoginFailures;
  if (current && Date.now() < current.until) current.fails += 1;
  else bucket.__adminLoginFailures = { fails: 1, until: Date.now() + 15 * 60_000 };
}
export function adminLoginReset() { bucket.__adminLoginFailures = undefined; }
