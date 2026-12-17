import { matchPath } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";

const AUTH_PATHS = new Set<string>([
  ROUTES.login,
  ROUTES.register,
  ROUTES.verifyOtp,
  ROUTES.forgotPassword,
  ROUTES.resetPassword,
]);

// Query names that other pages may use to pass the return URL.
const REDIRECT_QUERY_KEYS = [
  "from",
  "redirect",
  "returnTo",
  "returnUrl",
  "next",
];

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

  // The workspace needs a started attempt, which a login redirect cannot carry.
  const workspace = matchPath(ROUTES.typingWorkspace, pathname);
  if (workspace?.params.examId) {
    return `${ROUTES.typingExam(workspace.params.examId)}?tab=passages`;
  }

  return value;
}

type LocationLike = { search: string; state: unknown };

/**
 * Where to go after login. Looks at router state first (`state.from`), then at
 * the URL (`?from=`, `?redirect=`, `?returnTo=`, `?returnUrl=`, `?next=`).
 * Use this in PublicRoute AND in LoginPage, so both always agree.
 */
export function getRedirectTarget(
  location: LocationLike,
  fallback: string = ROUTES.typingExams,
): string {
  const stateFrom = (location.state as { from?: unknown } | null)?.from;
  const fromState = getSafeRedirect(stateFrom, "");
  if (fromState) return fromState;

  const params = new URLSearchParams(location.search);
  for (const key of REDIRECT_QUERY_KEYS) {
    const fromQuery = getSafeRedirect(params.get(key), "");
    if (fromQuery) return fromQuery;
  }
  return fallback;
}
