import { Outlet } from "react-router-dom";

/**
 * Auth pages already wrap themselves in <AuthLayout>, so this route layout
 * keeps authentication screens out of the page fade used for content pages.
 */
export function AuthRouteLayout() {
  return <div className="auth-shell"><Outlet /></div>;
}
