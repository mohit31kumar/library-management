import "server-only";

/**
 * Conservative single-instance throttle for kiosk login only.
 * Production multi-instance deployments need a shared rate limiter.
 */
const attempts = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;
export function canAttemptLogin(): boolean {
  const state = attempts.get("kiosk");
  if (!state) return true;
  if (Date.now() > state.until) {
    attempts.delete("kiosk");
    return true;
  }
  return state.count < MAX_ATTEMPTS;
}
export function markFailedLogin() {
  const now = Date.now();
  const state = attempts.get("kiosk");
  if (!state || now > state.until) attempts.set("kiosk", { count: 1, until: now + WINDOW_MS });
  else state.count += 1;
}
export function resetLoginAttempts() {
  attempts.delete("kiosk");
}
