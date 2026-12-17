import { Navigate, Outlet, useLocation } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";
import { RouteLoading } from "./RouteLoading";

/**
 * AUTH-ONLY pages. Rendered inside MainLayout, so the loader is inline and
 * the navbar stays on screen instead of the whole page flashing.
 */
export function ProtectedRoute() {
  const { status, signedOut } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <RouteLoading />;
  }

  if (status === "unauthenticated") {
    // Manual logout goes home.
    if (signedOut) {
      return <Navigate to={ROUTES.home} replace />;
    }

    // Expired session or direct visit goes to login, then back here.
    const redirect = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={ROUTES.login} replace state={{ from: redirect }} />;
  }

  return <Outlet />;
}
