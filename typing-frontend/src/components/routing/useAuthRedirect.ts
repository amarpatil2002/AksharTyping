import { useCallback } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { getRedirectTarget, getSafeRedirect } from "./SafeRedirect";

// Keep in sync with the routes inside <ProtectedRoute /> in AppRoutes.
const PROTECTED_PATHS = [
  ROUTES.profile,
  ROUTES.dashboard,
  ROUTES.results,
  ROUTES.resultDetail,
];

/**
 * THE one place that decides where login / register / OTP / reset go.
 * Use it in AuthModal, the auth route wrapper and any "please sign in" button,
 * so every screen sends the user to the same, safe place.
 *
 *   afterLogin()   after a successful sign-in  -> the page they came from
 *   afterClose()   when the auth modal is closed -> back, or home if that page
 *                  needs a login (otherwise the modal would just reopen)
 *   toLogin(from)  send a guest to the login modal and come back to `from`
 *   toRegister(from)  same, for the register modal
 */
export function useAuthRedirect() {
  const navigate = useNavigate();
  const location = useLocation();

  const afterLogin = useCallback(() => {
    navigate(getRedirectTarget(location), { replace: true });
  }, [navigate, location]);

  const afterClose = useCallback(() => {
    const state = location.state as { from?: string } | null;
    const from = getSafeRedirect(state?.from, ROUTES.home);
    const pathname = from.split(/[?#]/)[0];
    const isProtected = PROTECTED_PATHS.some((path) =>
      matchPath(path, pathname),
    );

    navigate(isProtected ? ROUTES.home : from, { replace: true });
  }, [navigate, location]);

  const toLogin = useCallback(
    (from?: string) =>
      navigate(ROUTES.login, { state: from ? { from } : undefined }),
    [navigate],
  );

  const toRegister = useCallback(
    (from?: string) =>
      navigate(ROUTES.register, { state: from ? { from } : undefined }),
    [navigate],
  );

  return { afterLogin, afterClose, toLogin, toRegister };
}
