import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f9ff] text-slate-900">
      <Navbar />
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
