import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import { RouteLoading } from "../routing/RouteLoading";
import { Navbar } from "./Navbar";

/**
 * Single shell for every page that shows the navbar - guest-only pages are
 * NOT here, but open-to-all AND logged-in pages are. Because it is one layout
 * route, the Navbar stays mounted when you move between them (no remount,
 * no flicker, menus keep state).
 *
 * Suspense lives here, so a lazy page can never "forget" its wrapper and the
 * navbar remains visible while a page chunk loads.
 */
export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f9ff] text-slate-900">
      <Navbar />
      <main className="min-w-0 flex-1">
        <Suspense fallback={<RouteLoading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
