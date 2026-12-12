import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import { PageTransition } from "../routing/PageTransition";
import { RouteLoading } from "../routing/RouteLoading";

/**
 * Auth pages already wrap themselves in <AuthLayout>, so this route layout
 * only supplies the Suspense boundary and the page fade.
 */
export function AuthRouteLayout() {
  return (
    <Suspense fallback={<RouteLoading fullScreen />}>
      <PageTransition>
        <Outlet />
      </PageTransition>
    </Suspense>
  );
}
