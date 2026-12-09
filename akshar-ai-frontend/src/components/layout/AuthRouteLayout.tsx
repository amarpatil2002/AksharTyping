import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import { RouteLoading } from "../routing/RouteLoading";

/**
 * Auth pages (LoginPage, RegisterPage, ...) already wrap themselves in
 * <AuthLayout>, so this route layout only supplies the Suspense boundary.
 */
export function AuthRouteLayout() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Outlet />
    </Suspense>
  );
}
