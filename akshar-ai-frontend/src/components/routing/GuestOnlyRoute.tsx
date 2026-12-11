import { Navigate, Outlet } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";
import { FullPageLoader } from "../ui/FullPageLoader";

/** Routes intended for visitors. Wait for session restoration before redirecting. */
export function GuestOnlyRoute() {
  const { status } = useAuth();

  if (status === "loading") {
    return <FullPageLoader />;
  }

  if (status === "authenticated") {
    return <Navigate to={ROUTES.dashboard} replace />;
  }

  return <Outlet />;
}
