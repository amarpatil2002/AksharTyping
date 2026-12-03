import { Navigate, Outlet, useLocation } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";
import { FullPageLoader } from "../ui/FullPageLoader";

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <FullPageLoader />;
  }

  if (status === "unauthenticated") {
    const redirect = `${location.pathname}${location.search}${location.hash}`;

    return <Navigate to={ROUTES.login} replace state={{ from: redirect }} />;
  }

  return <Outlet />;
}
