import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../../features/auth/context/useAuth";
import { FullPageLoader } from "../ui/FullPageLoader";
import { getSafeRedirect } from "./SafeRedirect";

/**
 * GUEST-ONLY pages (login, register, forgot-password...).
 * Logged-in users are sent back to where they came from, not blindly to the
 * dashboard, so ProtectedRoute -> login -> original page works.
 */
export function PublicRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <FullPageLoader />;
  }

  if (status === "authenticated") {
    const from = (location.state as { from?: unknown } | null)?.from;
    return <Navigate to={getSafeRedirect(from)} replace />;
  }

  return <Outlet />;
}
