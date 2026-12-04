import { Outlet } from "react-router-dom";

export function TypingWorkspaceLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
