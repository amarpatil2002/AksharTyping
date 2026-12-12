import { Navigate, Outlet } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";
import { RouteLoading } from "./RouteLoading";

/**
 * Routes intended for visitors. Waits for session restoration before
 * redirecting. Sits inside MainLayout, so the loader is inline (navbar stays)
 * and is delayed, which means a quick session check shows no flash at all.
 */
export function GuestOnlyRoute() {
  const { status } = useAuth();

  if (status === "loading") {
    return <RouteLoading />;
  }

  if (status === "authenticated") {
    return <Navigate to={ROUTES.dashboard} replace />;
  }

  return <Outlet />;
}
