import "server-only";

/** Single-process throttle; use a shared limiter when deploying multiple workers. */
const limitState = globalThis as typeof globalThis & { __developerAuthLimiter?: { failures: number; windowEnd: number } };
export function checkDeveloperLoginLimit(): boolean {
  const now = Date.now();
  if (!limitState.__developerAuthLimiter || now >= limitState.__developerAuthLimiter.windowEnd) {
    limitState.__developerAuthLimiter = { failures: 0, windowEnd: now + 15 * 60_000 };
  }
  return limitState.__developerAuthLimiter.failures < 5;
}
export function failDeveloperLogin() {
  if (limitState.__developerAuthLimiter) limitState.__developerAuthLimiter.failures++;
}
export function clearDeveloperLoginLimit() {
  limitState.__developerAuthLimiter = undefined;
}
