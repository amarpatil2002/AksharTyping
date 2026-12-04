import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  ClipboardList,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Trophy,
  X,
} from "lucide-react";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (!parts.length) return "AI";

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// --------------------------------------------------
// Guest navigation
// --------------------------------------------------

const guestNavigation = [
  {
    label: "Home",
    to: ROUTES.home,
    icon: House,
  },
  {
    label: "Typing Exams",
    to: ROUTES.typingExams,
    icon: ClipboardList,
  },
];

// --------------------------------------------------
// Authenticated navigation
// --------------------------------------------------

const userNavigation = [
  {
    label: "Home",
    to: ROUTES.home,
    icon: House,
  },
  {
    label: "Typing Exams",
    to: ROUTES.typingExams,
    icon: ClipboardList,
  },
  {
    label: "My Results",
    to: ROUTES.results,
    icon: Trophy,
  },
  {
    label: "My Attempts",
    to: ROUTES.myAttempts,
    icon: ClipboardList,
  },
];

// --------------------------------------------------
// Navbar component
// --------------------------------------------------

export function Navbar() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const isAuthenticated = status === "authenticated" && Boolean(user);

  const navigation = isAuthenticated ? userNavigation : guestNavigation;

  // ------------------------------------------------
  // Close menus
  // ------------------------------------------------

  function closeMenus() {
    setMobileOpen(false);
    setAccountOpen(false);
  }

  // ------------------------------------------------
  // Logout
  // ------------------------------------------------

  async function handleLogout() {
    closeMenus();

    await logout();

    navigate(ROUTES.home, {
      replace: true,
    });
  }

  // ------------------------------------------------
  // Desktop navigation styling
  // ------------------------------------------------

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    [
      "flex items-center gap-2 rounded-lg px-3 py-2.5",
      "text-sm font-semibold transition-colors duration-200",
      isActive
        ? "bg-blue-600 text-white shadow-sm"
        : "text-slate-600 hover:bg-blue-50 hover:text-blue-700",
    ].join(" ");

  // ------------------------------------------------
  // Mobile navigation styling
  // ------------------------------------------------

  const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    [
      "flex items-center gap-3 rounded-xl px-4 py-3",
      "text-sm font-semibold transition-colors",
      isActive
        ? "bg-blue-600 text-white shadow-sm"
        : "text-slate-700 hover:bg-blue-50 hover:text-blue-700",
    ].join(" ");

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-md">
      {/* ==========================================
          MAIN NAVBAR
      ========================================== */}

      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-5 px-4 sm:px-6 lg:px-8">
        {/* Brand */}

        <Link
          to={ROUTES.home}
          onClick={closeMenus}
          className="flex shrink-0 items-center gap-2.5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-lg font-black text-white">
            A
          </span>

          <span className="text-xl font-black tracking-tight text-slate-950">
            Akshar<span className="text-blue-600"> AI</span>
          </span>
        </Link>

        {/* ========================================
            DESKTOP NAVIGATION
        ======================================== */}

        <nav className="ml-5 hidden items-center gap-1 xl:flex">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.home}
                className={navLinkClass}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* ========================================
            DESKTOP RIGHT SECTION
        ======================================== */}

        <div className="ml-auto hidden items-center gap-3 xl:flex">
          {/* Guest actions */}

          {!isAuthenticated && status !== "loading" && (
            <>
              <Link
                to={ROUTES.login}
                className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
              >
                Log in
              </Link>

              <Link
                to={ROUTES.register}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                Sign Up
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}

          {/* Authenticated actions */}

          {isAuthenticated && user && (
            <>
              {/* Notifications */}

              <button
                type="button"
                aria-label="Notifications"
                className="relative rounded-lg p-2.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
              >
                <Bell className="h-5 w-5" />

                <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-blue-600" />
              </button>

              {/* Account dropdown */}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  aria-label="Open account menu"
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-2.5 py-2 transition hover:bg-slate-50"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-9 w-9 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950 text-xs font-bold text-white">
                      {getInitials(user.name)}
                    </span>
                  )}

                  <span className="max-w-[120px] text-left">
                    <span className="block truncate text-sm font-bold text-slate-900">
                      {user.name}
                    </span>

                    <span className="block text-[11px] text-slate-500">
                      {user.role === "admin" ? "Administrator" : "Student"}
                    </span>
                  </span>

                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition ${
                      accountOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Dropdown content */}

                {accountOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Close account menu"
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setAccountOpen(false)}
                    />

                    <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                      {/* User information */}

                      <div className="border-b border-slate-100 bg-slate-50 px-4 py-4">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {user.name}
                        </p>

                        <p className="mt-1 truncate text-xs text-slate-500">
                          {user.email}
                        </p>
                      </div>

                      {/* Account links */}

                      <div className="p-2">
                        <Link
                          to={ROUTES.dashboard}
                          onClick={closeMenus}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                        >
                          <LayoutDashboard className="h-4 w-4" />
                          Dashboard
                        </Link>

                        <Link
                          to={ROUTES.myAttempts}
                          onClick={closeMenus}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                        >
                          <ClipboardList className="h-4 w-4" />
                          My Attempts
                        </Link>

                        <Link
                          to={ROUTES.results}
                          onClick={closeMenus}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Trophy className="h-4 w-4" />
                          My Results
                        </Link>

                        <Link
                          to={ROUTES.settings}
                          onClick={closeMenus}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Settings className="h-4 w-4" />
                          Settings
                        </Link>
                      </div>

                      {/* Logout */}

                      <div className="border-t border-slate-100 p-2">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          <LogOut className="h-4 w-4" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* ========================================
            MOBILE MENU BUTTON
        ======================================== */}

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileOpen}
          className="ml-auto rounded-lg border border-slate-200 p-2.5 text-slate-700 transition hover:bg-slate-50 xl:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* ==========================================
          MOBILE NAVIGATION
      ========================================== */}

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white shadow-lg xl:hidden">
          <div className="mx-auto max-w-7xl space-y-2 px-4 py-4 sm:px-6">
            {/* Navigation links */}

            <nav className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === ROUTES.home}
                    onClick={closeMenus}
                    className={mobileNavLinkClass}
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            {/* Guest mobile actions */}

            {!isAuthenticated && status !== "loading" && (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                <Link
                  to={ROUTES.login}
                  onClick={closeMenus}
                  className="rounded-xl border border-slate-200 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Log in
                </Link>

                <Link
                  to={ROUTES.register}
                  onClick={closeMenus}
                  className="rounded-xl bg-blue-600 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Sign Up
                </Link>
              </div>
            )}

            {/* Authenticated mobile account */}

            {isAuthenticated && user && (
              <div className="border-t border-slate-100 pt-4">
                {/* User information */}

                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-11 w-11 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-xs font-bold text-white">
                      {getInitials(user.name)}
                    </span>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {user.name}
                    </p>

                    <p className="truncate text-xs text-slate-500">
                      {user.email}
                    </p>
                  </div>
                </div>

                {/* Account links */}

                <div className="mt-2 space-y-1">
                  <Link
                    to={ROUTES.dashboard}
                    onClick={closeMenus}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </Link>

                  <Link
                    to={ROUTES.myAttempts}
                    onClick={closeMenus}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <ClipboardList className="h-4 w-4" />
                    My Attempts
                  </Link>

                  <Link
                    to={ROUTES.results}
                    onClick={closeMenus}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Trophy className="h-4 w-4" />
                    My Results
                  </Link>

                  <Link
                    to={ROUTES.settings}
                    onClick={closeMenus}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </Link>

                  {/* Logout */}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
