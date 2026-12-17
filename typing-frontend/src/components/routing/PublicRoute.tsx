import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../../features/auth/context/useAuth";
import { RouteLoading } from "./RouteLoading";
import { getRedirectTarget } from "./SafeRedirect";

/**
 * GUEST-ONLY pages (login, register, forgot-password...).
 * Logged-in users are sent back to where they came from (router state or
 * ?redirect= in the URL), not blindly to the dashboard.
 */
export function PublicRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <RouteLoading fullScreen />;
  }

  if (status === "authenticated") {
    return <Navigate to={getRedirectTarget(location)} replace />;
  }

  return <Outlet />;
}
