import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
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
  Layers,
  MapPin,
  Star,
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
    to: null,
  },
  {
    label: "Pricing",
    to: null,
  },
];

const examDropdownItems: NavigationItem[] = [
  {
    label: "All Examinations",
    to: ROUTES.typingExams,
    icon: Keyboard,
  },
  {
    label: "Central Exams",
    to: null,
    icon: Layers,
  },
  {
    label: "State Exams",
    to: null,
    icon: MapPin,
  },
  {
    label: "Popular Exams",
    to: null,
    icon: Star,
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
  const [examDropdownOpen, setExamDropdownOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileExamOpen, setMobileExamOpen] = useState(false);

  const isAuthenticated = status === "authenticated" && Boolean(user);

  const isLoading = status === "loading";

  // ------------------------------------------------
  // Close menus
  // ------------------------------------------------

  function closeMenus() {
    setMobileOpen(false);
    setExamDropdownOpen(false);
    setAccountOpen(false);
    setMobileExamOpen(false);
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
      "inline-flex items-center gap-2 rounded-lg px-3 py-2.5",
      "text-sm font-semibold transition-all duration-200",
      isActive
        ? "bg-blue-100 text-blue-800"
        : "text-slate-700 hover:bg-blue-50 hover:text-blue-700",
    ].join(" ");

  // ------------------------------------------------
  // Dropdown navigation item
  // ------------------------------------------------

  function DropdownItem({
    item,
    onClick,
  }: {
    item: NavigationItem;
    onClick: () => void;
  }) {
    const Icon = item.icon;

    if (!item.to) {
      return (
        <div
          aria-disabled="true"
          title="This section is not available yet"
          className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400"
        >
          {Icon && <Icon className="h-4 w-4" />}
          <span>{item.label}</span>
          <span className="ml-auto text-[9px] font-bold uppercase tracking-wide text-slate-400">
            Soon
          </span>
        </div>
      );
    }

    return (
      <Link
        to={item.to}
        onClick={onClick}
        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
      >
        {Icon && <Icon className="h-4 w-4 text-blue-600" />}
        {item.label}
      </Link>
    );
  }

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
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white shadow-sm">
      {/* ==========================================
          MAIN NAVBAR
      ========================================== */}

      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}

        <Link
          to={ROUTES.home}
          onClick={closeMenus}
          className="flex shrink-0 items-center gap-2.5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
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

          {mainNavigation
            .filter((item) => item.label === "Home")
            .map((item) => {
              if (!item.to) return null;

              const Icon = item.icon;

              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end
                  className={navLinkClass}
                >
                  {Icon && <Icon className="h-4 w-4" />}
                  {item.label}
                </NavLink>
              );
            })}

          {/* Typing Exams Dropdown */}

          <div className="relative">
            <button
              type="button"
              onClick={() => setExamDropdownOpen((open) => !open)}
              aria-expanded={examDropdownOpen}
              className={[
                "inline-flex items-center gap-2 rounded-lg px-4 py-2.5",
                "text-sm font-semibold transition",
                examDropdownOpen
                  ? "bg-blue-100 text-blue-800"
                  : "text-slate-700 hover:bg-blue-50 hover:text-blue-700",
              ].join(" ")}
            >
              <GraduationCap className="h-4 w-4" />
              Typing Exams
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  examDropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {examDropdownOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close examination dropdown"
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setExamDropdownOpen(false)}
                />

                <div className="absolute left-0 top-[calc(100%+12px)] z-50 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="px-3 py-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Explore examinations
                    </p>
                  </div>

                  {examDropdownItems.map((item) => (
                    <DropdownItem
                      key={item.label}
                      item={item}
                      onClick={closeMenus}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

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
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                Register Free
                <ArrowRight className="h-4 w-4" />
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
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-white bg-blue-600" />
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

                    <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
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
              to={ROUTES.home}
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
              <House className="h-5 w-5" />
              Home
            </NavLink>

            {/* Mobile exam dropdown */}

            <div>
              <button
                type="button"
                onClick={() => setMobileExamOpen((open) => !open)}
                aria-expanded={mobileExamOpen}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
              >
                <span className="flex items-center gap-3">
                  <GraduationCap className="h-5 w-5" />
                  Typing Exams
                </span>

                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    mobileExamOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {mobileExamOpen && (
                <div className="ml-4 mt-1 space-y-1 border-l-2 border-blue-100 pl-3">
                  {examDropdownItems.map((item) => {
                    const Icon = item.icon;

                    if (!item.to) {
                      return (
                        <div
                          key={item.label}
                          aria-disabled="true"
                          className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-slate-400"
                        >
                          {Icon && <Icon className="h-4 w-4" />}
                          {item.label}
                          <span className="ml-auto text-[9px] font-bold">
                            Soon
                          </span>
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={closeMenus}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                      >
                        {Icon && <Icon className="h-4 w-4 text-blue-600" />}
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Other navigation items */}

            {mainNavigation
              .filter((item) => item.label !== "Home")
              .map((item) => (
                <div
                  key={item.label}
                  aria-disabled={!item.to}
                  title={
                    !item.to ? "This section is not available yet" : undefined
                  }
                  className="flex cursor-not-allowed items-center rounded-xl px-4 py-3 text-sm font-semibold text-slate-400"
                >
                  {item.label}
                  <span className="ml-auto text-[9px] font-bold uppercase">
                    Soon
                  </span>
                </div>
              ))}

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
                    to={ROUTES.dashboard}
                    onClick={closeMenus}
                    icon={<LayoutDashboard className="h-4 w-4" />}
                  >
                    Dashboard
                  </MobileAccountLink>

                  {/* <MobileAccountLink
                    to={ROUTES.myAttempts}
                    onClick={closeMenus}
                    icon={<ClipboardList className="h-4 w-4" />}
                  >
                    My Attempts
                  </MobileAccountLink> */}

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
