import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Tags,
  Bell,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  House,
  Keyboard,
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
// Types
// --------------------------------------------------

type NavigationItem = {
  label: string;
  to: string | null;
  icon?: typeof House;
};

// --------------------------------------------------
// Navigation configuration
// null means that the route is not implemented yet.
// --------------------------------------------------

const mainNavigation: NavigationItem[] = [
  {
    label: "Home",
    to: ROUTES.home,
    icon: House,
  },
  {
    label: "Practice",
    to: ROUTES.practice,
    icon: Keyboard,
  },
  {
    label: "Exam Guide",
    to: ROUTES.examGuide,
    icon: BookOpen,
  },
  {
    label: "Pricing",
    to: ROUTES.pricing,
    icon: Tags,
  },
];

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function getInitials(name?: string) {
  if (!name?.trim()) return "AI";

  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// --------------------------------------------------
// Navbar
// --------------------------------------------------

export function Navbar() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Remember the current page, so login / register brings the user back here.
  const fromState = {
    from: `${location.pathname}${location.search}${location.hash}`,
  };

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu when the route changes.
  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  const isAuthenticated = status === "authenticated" && Boolean(user);
  const isLoading = status === "loading";

  // First nav item: "Home" for guests, "Dashboard" for logged-in users.
  const firstItem: NavigationItem = isAuthenticated
    ? { label: "Dashboard", to: ROUTES.dashboard, icon: LayoutDashboard }
    : { label: "Home", to: ROUTES.home, icon: House };
  const FirstIcon = firstItem.icon ?? House;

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
  // Desktop navigation styles
  // ------------------------------------------------

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    [
      "group relative inline-flex items-center gap-2 rounded-lg px-3 py-2.5",
      "text-sm font-semibold transition-all duration-200",
      "after:absolute after:inset-x-3 after:bottom-0.5 after:h-0.5 after:origin-left after:rounded-full after:bg-blue-600 after:transition-transform after:duration-300",
      isActive
        ? "bg-blue-50 text-blue-700 after:scale-x-100"
        : "text-slate-700 after:scale-x-0 hover:-translate-y-px hover:bg-blue-50/70 hover:text-blue-700 hover:after:scale-x-100",
    ].join(" ");

  // ------------------------------------------------
  // Account menu link
  // ------------------------------------------------

  function AccountLink({
    to,
    icon,
    children,
  }: {
    to: string | null;
    icon: ReactNode;
    children: ReactNode;
  }) {
    if (!to) {
      return null;
    }

    return (
      <Link
        to={to}
        onClick={closeMenus}
        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
      >
        {icon}
        {children}
      </Link>
    );
  }

  // ------------------------------------------------
  // Render
  // ------------------------------------------------

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        scrolled
          ? "border-slate-200 bg-white/85 shadow-md shadow-blue-900/5 backdrop-blur-lg"
          : "border-slate-200/70 bg-white"
      }`}
    >
      {/* ==========================================
          MAIN NAVBAR
      ========================================== */}

      <div className="mx-auto flex h-[68px] max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}

        <Link
          to={firstItem.to as string}
          onClick={closeMenus}
          className="group/brand flex shrink-0 items-center gap-2.5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-md shadow-blue-600/30 transition-transform duration-300 group-hover/brand:-rotate-6 group-hover/brand:scale-105">
            <Keyboard className="h-6 w-6" />
          </span>

          <span className="text-xl font-black tracking-tight text-slate-950">
            Akshar<span className="text-blue-600"> AI</span>
          </span>
        </Link>

        {/* ========================================
            DESKTOP NAVIGATION
        ======================================== */}

        <nav className="ml-5 hidden items-center gap-1 xl:flex">
          {/* Home */}

          {isLoading ? (
            // Placeholder while the session loads, so "Home" never flips to "Dashboard".
            <span className="h-9 w-24 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <NavLink to={firstItem.to as string} end className={navLinkClass}>
              <FirstIcon className="h-4 w-4" />
              {firstItem.label}
            </NavLink>
          )}

          {/* Typing Exams - Direct Navigation */}

          <NavLink to={ROUTES.typingExams} className={navLinkClass}>
            <GraduationCap className="h-4 w-4" />
            Typing Exams
          </NavLink>

          {/* Other navigation items */}

          {mainNavigation
            .filter((item) => item.label !== "Home")
            .map((item) => {
              if (!item.to) {
                return (
                  <span
                    key={item.label}
                    aria-disabled="true"
                    title="This section is not available yet"
                    className="cursor-not-allowed rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-400"
                  >
                    {item.label}
                  </span>
                );
              }

              return (
                <NavLink key={item.label} to={item.to} className={navLinkClass}>
                  {item.icon && <item.icon className="h-4 w-4" />}
                  {item.label}
                </NavLink>
              );
            })}
        </nav>

        {/* ========================================
            RIGHT SECTION
        ======================================== */}

        <div className="ml-auto hidden items-center gap-3 xl:flex">
          {/* Guest actions */}

          {!isAuthenticated && !isLoading && (
            <>
              <Link
                to={ROUTES.login}
                state={fromState}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                Log In
              </Link>

              <Link
                to={ROUTES.register}
                state={fromState}
                className="group inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/30"
              >
                Register Free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </>
          )}

          {/* Loading state */}

          {isLoading && (
            <div className="h-10 w-32 animate-pulse rounded-lg bg-slate-100" />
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
                <span className="absolute right-2 top-2 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500 opacity-60" />
                  <span className="relative h-2 w-2 rounded-full border border-white bg-blue-600" />
                </span>
              </button>

              {/* Account dropdown */}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 transition hover:border-blue-200 hover:bg-blue-50/50"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-9 w-9 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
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

                {accountOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Close account dropdown"
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setAccountOpen(false)}
                    />

                    <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                      <div className="border-b border-slate-100 bg-slate-50 px-4 py-4">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {user.name}
                        </p>

                        <p className="mt-1 truncate text-xs text-slate-500">
                          {user.email}
                        </p>
                      </div>

                      <div className="space-y-1 p-2">
                        <AccountLink
                          to={ROUTES.profile}
                          icon={<ClipboardList className="h-4 w-4" />}
                        >
                          Profile
                        </AccountLink>

                        <AccountLink
                          to={ROUTES.dashboard}
                          icon={<LayoutDashboard className="h-4 w-4" />}
                        >
                          Dashboard
                        </AccountLink>

                        <AccountLink
                          to={ROUTES.results}
                          icon={<Trophy className="h-4 w-4" />}
                        >
                          My Results
                        </AccountLink>

                        <AccountLink
                          to={ROUTES.settings}
                          icon={<Settings className="h-4 w-4" />}
                        >
                          Settings
                        </AccountLink>
                      </div>

                      <div className="border-t border-slate-100 p-2">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          <LogOut className="h-4 w-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Mobile menu button */}

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          className="ml-auto rounded-lg border border-slate-200 p-2.5 text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 xl:hidden"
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
            {/* Home */}

            <NavLink
              to={firstItem.to as string}
              end
              onClick={closeMenus}
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold",
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-700 hover:bg-blue-50 hover:text-blue-700",
                ].join(" ")
              }
            >
              <FirstIcon className="h-5 w-5" />
              {firstItem.label}
            </NavLink>

            {/* Typing Exams - Direct Navigation */}

            <NavLink
              to={ROUTES.typingExams}
              onClick={closeMenus}
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold",
                  isActive
                    ? "bg-blue-600 text-white"
                    : "text-slate-700 hover:bg-blue-50 hover:text-blue-700",
                ].join(" ")
              }
            >
              <GraduationCap className="h-5 w-5" />
              Typing Exams
            </NavLink>

            {/* Other navigation items */}

            {mainNavigation
              .filter((item) => item.label !== "Home" && item.to)
              .map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.label}
                    to={item.to as string}
                    onClick={closeMenus}
                    className={({ isActive }) =>
                      [
                        "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold",
                        isActive
                          ? "bg-blue-600 text-white"
                          : "text-slate-700 hover:bg-blue-50 hover:text-blue-700",
                      ].join(" ")
                    }
                  >
                    {Icon && <Icon className="h-5 w-5" />}
                    {item.label}
                  </NavLink>
                );
              })}

            {/* Guest actions */}

            {!isAuthenticated && !isLoading && (
              <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                <Link
                  to={ROUTES.login}
                  state={fromState}
                  onClick={closeMenus}
                  className="rounded-xl border border-slate-200 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Log In
                </Link>

                <Link
                  to={ROUTES.register}
                  state={fromState}
                  onClick={closeMenus}
                  className="rounded-xl bg-blue-600 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Register Free
                </Link>
              </div>
            )}

            {/* Authenticated account */}

            {isAuthenticated && user && (
              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-11 w-11 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-xs font-bold text-white">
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

                <div className="mt-2 space-y-1">
                  <MobileAccountLink
                    to={ROUTES.results}
                    onClick={closeMenus}
                    icon={<Trophy className="h-4 w-4" />}
                  >
                    My Results
                  </MobileAccountLink>

                  <MobileAccountLink
                    to={ROUTES.settings}
                    onClick={closeMenus}
                    icon={<Settings className="h-4 w-4" />}
                  >
                    Settings
                  </MobileAccountLink>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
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

// --------------------------------------------------
// Mobile account link
// --------------------------------------------------

function MobileAccountLink({
  to,
  onClick,
  icon,
  children,
}: {
  to: string | null;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  if (!to) return null;

  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
    >
      {icon}
      {children}
    </Link>
  );
}
