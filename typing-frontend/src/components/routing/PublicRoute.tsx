import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../../features/auth/context/useAuth";
import { RouteLoading } from "./RouteLoading";
import { ROUTES } from "../../app/config/routes";

/**
 * GUEST-ONLY pages (login, register, forgot-password...).
 * Logged-in users are sent to the typing exams page.
 */
export function PublicRoute() {
  const { status } = useAuth();
  if (status === "loading") {
    return <RouteLoading fullScreen />;
  }

  if (status === "authenticated") {
    return <Navigate to={ROUTES.typingExams} replace />;
  }

  return <Outlet />;
}
