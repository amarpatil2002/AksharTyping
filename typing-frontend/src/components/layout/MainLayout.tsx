import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import { PageTransition } from "../routing/PageTransition";
import { RouteLoading } from "../routing/RouteLoading";
import { Navbar } from "./Navbar";

/**
 * Single shell for every page that shows the navbar. The navbar stays mounted
 * while pages change; only the page area fades between routes.
 */
export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f9ff] text-slate-900">
      <Navbar />
      <main className="min-w-0 flex-1">
        <Suspense fallback={<RouteLoading />}>
          <PageTransition>
            <Outlet />
          </PageTransition>
        </Suspense>
      </main>
    </div>
  );
}
