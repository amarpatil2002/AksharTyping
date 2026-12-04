import { Outlet } from "react-router-dom";

import { Navbar } from "./Navbar";

export function AppLayout() {
  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      <Navbar />

      <main className="min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
