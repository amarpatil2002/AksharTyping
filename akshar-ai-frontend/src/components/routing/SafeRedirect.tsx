import { ROUTES } from "../../app/config/routes";

const AUTH_PATHS = new Set<string>([
  ROUTES.login,
  ROUTES.register,
  ROUTES.verifyOtp,
  ROUTES.forgotPassword,
  ROUTES.resetPassword,
]);

/**
 * Accepts only same-origin, in-app paths. Blocks open-redirects such as
 * "//evil.com", "/\evil.com", "https://evil.com" and control-character tricks,
 * and never bounces the user back into an auth screen.
 */
export function getSafeRedirect(
  value: unknown,
  fallback: string = ROUTES.dashboard,
): string {
  if (typeof value !== "string" || value.length === 0) return fallback;

  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\\]/.test(value)) return fallback;

  const pathname = value.split(/[?#]/)[0];
  if (AUTH_PATHS.has(pathname)) return fallback;

  return value;
}
