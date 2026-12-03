import { Navigate, Outlet } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";
import { FullPageLoader } from "../ui/FullPageLoader";

export function PublicRoute() {
  const { status } = useAuth();

  if (status === "loading") {
    return <FullPageLoader />;
  }

  if (status === "authenticated") {
    return <Navigate to={ROUTES.dashboard} replace />;
  }

  return <Outlet />;
}
