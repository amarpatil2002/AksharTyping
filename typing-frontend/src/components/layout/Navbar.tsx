import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  AlignLeft,
  ArrowRight,
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileText,
  Globe,
  GraduationCap,
  Hash,
  History,
  House,
  Keyboard,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Trophy,
  TrophyIcon,
  Type,
  X,
} from "lucide-react";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";
import {
  LANGUAGES,
  MODE_INFO,
  MODE_ORDER,
  type PracticeMode,
} from "../../features/typing-practice/data/languages";
import { practiceTabUrl } from "../../features/typing-practice/utils/urls";
import { notify } from "../../utils/notify";

// --------------------------------------------------
// Types
// --------------------------------------------------

type NavigationItem = {
  label: string;
  compactLabel?: string;
  to: string | null;
  icon?: typeof House;
  badge?: string;
};

type PracticeMenuItem = {
  label: string;
  compactLabel: string;
  description: string;
  to: string;
  icon: typeof House;
  badge?: string;
};

// --------------------------------------------------
// Navigation configuration
// --------------------------------------------------

const mainNavigation: NavigationItem[] = [
  { label: "Exams", to: ROUTES.typingExams, icon: GraduationCap },
  { label: "Guide", to: ROUTES.examGuide, icon: BookOpen },
  { label: "Leaderboard", to: ROUTES.leaderboard, icon: TrophyIcon },
];

const MODE_MENU_ICON: Record<PracticeMode, typeof House> = {
  basics: Layers,
  words: Type,
  sentences: AlignLeft,
  paragraph: FileText,
  numbers: Hash,
};

const practiceMenu: PracticeMenuItem[] = [
  {
    label: "All Languages",
    compactLabel: "All Languages",
    description: `Browse all ${LANGUAGES.length} supported languages, scripts & layouts`,
    to: ROUTES.practice,
    icon: Globe,
    badge: "Start",
  },
  ...MODE_ORDER.map((mode) => ({
    label: MODE_INFO[mode].label,
    compactLabel: MODE_INFO[mode].label,
    description: MODE_INFO[mode].desc,
    to: ROUTES.practiceSession(
      "english",
      mode,
      MODE_INFO[mode].defaultDuration,
      mode === "basics" ? 1 : undefined,
    ),
    icon: MODE_MENU_ICON[mode],
  })),
  {
    label: "Finger Map",
    compactLabel: "Finger Map",
    description: "Inspect InScript, Remington, Tamil99, Nudi and finger zones",
    to: practiceTabUrl("keymap"),
    icon: LayoutGrid,
  },
  {
    label: "History",
    compactLabel: "History",
    description: "Your WPM, KDPH and accuracy, saved on this device",
    to: practiceTabUrl("history"),
    icon: History,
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
// Navbar + Responsive Sidebar
// --------------------------------------------------

export function Navbar() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const fromState = {
    from: `${location.pathname}${location.search}${location.hash}`,
  };

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarPracticeOpen, setSidebarPracticeOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
    setSidebarPracticeOpen(false);
    setPracticeOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [sidebarOpen]);

  const isAuthenticated = status === "authenticated" && Boolean(user);
  const isLoading = status === "loading";

  const isPracticeActive =
    location.pathname === ROUTES.practice ||
    location.pathname.startsWith(`${ROUTES.practice}/`);

  const firstItem: NavigationItem = isAuthenticated
    ? {
        label: "Dashboard",
        compactLabel: "Dashboard",
        to: ROUTES.dashboard,
        icon: LayoutDashboard,
      }
    : {
        label: "Home",
        compactLabel: "Home",
        to: ROUTES.home,
        icon: House,
      };
  const FirstIcon = firstItem.icon ?? House;

  function closeMenus() {
    setSidebarOpen(false);
    setSidebarPracticeOpen(false);
    setPracticeOpen(false);
    setAccountOpen(false);
  }

  function handleLogout() {
    closeMenus();
    // Start the route change before auth state updates, avoiding a race with
    // ProtectedRoute's own redirect and letting the normal page transition run.
    navigate(ROUTES.home, {
      replace: true,
    });
    void logout();
    notify.success("Signed out successfully.");
  }

  const baseLinkClass = [
    "group relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2.5",
    "text-sm font-semibold transition-all duration-200",
    "after:absolute after:inset-x-2.5 after:bottom-0.5 after:h-0.5 after:origin-left after:rounded-full after:bg-indigo-600 after:transition-transform after:duration-300",
  ].join(" ");

  const activeLinkClass = "bg-indigo-50 text-indigo-700 after:scale-x-100";
  const idleLinkClass =
    "text-slate-700 after:scale-x-0 hover:-translate-y-px hover:bg-indigo-50/70 hover:text-indigo-700 hover:after:scale-x-100";

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `${baseLinkClass} ${isActive ? activeLinkClass : idleLinkClass}`;

  const sidebarLinkClass = ({ isActive }: { isActive: boolean }) =>
    [
      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm",
      isActive
        ? "bg-indigo-600 text-white"
        : "text-slate-700 hover:bg-indigo-50 hover:text-indigo-700",
    ].join(" ");

  return (
    <>
      <header
        className={`sticky top-0 z-50 border-b transition-all duration-300 ${
          scrolled
            ? "border-slate-200 bg-white/85 shadow-md shadow-indigo-900/5 backdrop-blur-lg"
            : "border-slate-200/70 bg-white"
        }`}
      >
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 pl-1 pr-4 xl:px-6 2xl:px-8">
          {/* Brand Logo: right side below xl, left side on xl+ */}
          <Link
            to={firstItem.to as string}
            onClick={closeMenus}
            className="group/brand order-last ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-2.5 xl:order-first xl:ml-0"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-md shadow-indigo-600/30 transition-transform duration-300 group-hover/brand:-rotate-6 group-hover/brand:scale-105 sm:h-10 sm:w-10">
              <Keyboard className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>

            <span className="text-lg font-black tracking-tight text-slate-950 sm:text-xl">
              Akshar<span className="text-indigo-600"> AI</span>
            </span>
          </Link>

          {/* ========================================
              DESKTOP NAVIGATION (xl+)
          ======================================== */}
          <nav
            aria-label="Main"
            className="ml-2 hidden items-center gap-1 xl:flex 2xl:ml-5"
          >
            {isLoading ? (
              <span className="h-9 w-24 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <NavLink to={firstItem.to as string} end className={navLinkClass}>
                <FirstIcon className="h-4 w-4" />
                {firstItem.label}
              </NavLink>
            )}

            <div
              className="relative"
              onMouseEnter={() => setPracticeOpen(true)}
              onMouseLeave={() => setPracticeOpen(false)}
              onFocus={() => setPracticeOpen(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setPracticeOpen(false);
                }
              }}
            >
              <Link
                to={ROUTES.practice}
                aria-haspopup="true"
                aria-expanded={practiceOpen}
                className={`${baseLinkClass} ${
                  isPracticeActive ? activeLinkClass : idleLinkClass
                }`}
              >
                <Keyboard className="h-4 w-4" />
                <span>Practice</span>
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-bold text-emerald-800">
                  Free
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                    practiceOpen ? "rotate-180 text-indigo-600" : ""
                  }`}
                />
              </Link>

              {practiceOpen && (
                <div className="absolute left-0 top-full z-50 w-[430px] pt-2">
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-indigo-950/10">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Free Practice · No Login
                      </span>
                      <span className="text-xs font-semibold text-indigo-600">
                        {LANGUAGES.length} Languages
                      </span>
                    </div>

                    <div className="max-h-[70vh] space-y-0.5 overflow-y-auto p-2">
                      {practiceMenu.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.label}
                            to={item.to}
                            onClick={closeMenus}
                            className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                          >
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100/80 text-indigo-600">
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2 text-sm font-bold leading-tight text-slate-900">
                                {item.label}
                                {item.badge && (
                                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">
                                    {item.badge}
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 block text-xs text-slate-500">
                                {item.description}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>

                    <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-right">
                      <Link
                        to={ROUTES.practice}
                        onClick={closeMenus}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        Choose language or stage
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {mainNavigation.map((item) => {
              if (!item.to) {
                return (
                  <span
                    key={item.label}
                    aria-disabled="true"
                    title="This section is not available yet"
                    className="cursor-not-allowed whitespace-nowrap rounded-lg px-2.5 py-2.5 text-sm font-semibold text-slate-400"
                  >
                    {item.label}
                  </span>
                );
              }

              return (
                <NavLink key={item.label} to={item.to} className={navLinkClass}>
                  {item.icon && <item.icon className="h-4 w-4" />}
                  {item.label}
                  {item.badge && (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-bold text-emerald-800">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* ========================================
              DESKTOP RIGHT SECTION (xl+)
          ======================================== */}
          <div className="ml-auto hidden shrink-0 items-center gap-2 whitespace-nowrap xl:flex">
            {!isAuthenticated && !isLoading && (
              <>
                <Link
                  to={ROUTES.login}
                  state={fromState}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  Log In
                </Link>

                <Link
                  to={ROUTES.register}
                  state={fromState}
                  className="group inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-600/25 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-600/30"
                >
                  Sign Up
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </>
            )}

            {isLoading && (
              <div className="h-10 w-32 animate-pulse rounded-lg bg-slate-100" />
            )}

            {isAuthenticated && user && (
              <>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative rounded-lg p-2.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Bell className="h-5 w-5" />
                  <span className="absolute right-2 top-2 flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-500 opacity-60" />
                    <span className="relative h-2 w-2 rounded-full border border-white bg-indigo-600" />
                  </span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((open) => !open)}
                    aria-expanded={accountOpen}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="h-9 w-9 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                        {getInitials(user.name)}
                      </span>
                    )}

                    <span className="max-w-[110px] text-left">
                      <span className="block truncate text-sm font-bold text-slate-900">
                        {user.name}
                      </span>

                      <span className="block text-xs text-slate-500">
                        {user.role === "admin" ? "Admin" : "Student"}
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
                            onClick={closeMenus}
                            icon={<ClipboardList className="h-4 w-4" />}
                          >
                            Profile
                          </AccountLink>

                          <AccountLink
                            to={ROUTES.dashboard}
                            onClick={closeMenus}
                            icon={<LayoutDashboard className="h-4 w-4" />}
                          >
                            Dashboard
                          </AccountLink>

                          <AccountLink
                            to={ROUTES.practice}
                            onClick={closeMenus}
                            icon={<Keyboard className="h-4 w-4" />}
                          >
                            Practice
                          </AccountLink>

                          <AccountLink
                            to={ROUTES.results}
                            onClick={closeMenus}
                            icon={<Trophy className="h-4 w-4" />}
                          >
                            Results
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

          {/* Below xl the full navigation would overlap, so use the sidebar */}
          <div className="order-first flex items-center xl:hidden">
            {/* Three-line menu button on the left (< xl) */}
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? "Close menu" : "Open menu"}
              aria-expanded={sidebarOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
            >
              {sidebarOpen ? (
                <X className="h-6 w-6 text-indigo-600" />
              ) : (
                <Menu className="h-6 w-6 text-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ==========================================
          SMALL & TABLET LEFT SIDEBAR (< xl)
      ========================================== */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex xl:hidden">
          <button
            type="button"
            aria-label="Close sidebar backdrop"
            onClick={closeMenus}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
          />

          <aside
            aria-label="Sidebar navigation"
            className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-slate-200 bg-white shadow-2xl sm:w-80"
          >
            {/* Sidebar Header */}
            <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-sm font-extrabold tracking-tight text-slate-900">
                Akshar<span className="text-indigo-600"> AI</span>
              </span>

              <button
                type="button"
                onClick={closeMenus}
                aria-label="Close sidebar"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Sidebar Links */}
            <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
              <NavLink
                to={firstItem.to as string}
                end
                onClick={closeMenus}
                className={sidebarLinkClass}
              >
                <FirstIcon className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {firstItem.compactLabel ?? firstItem.label}
                </span>
              </NavLink>

              <div className="rounded-lg border border-slate-100 bg-slate-50/80">
                <div className="flex items-center justify-between pr-1.5">
                  <Link
                    to={ROUTES.practice}
                    onClick={closeMenus}
                    className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-800 sm:text-sm"
                  >
                    <Keyboard className="h-4 w-4 shrink-0 text-indigo-600" />
                    <span className="truncate">Practice</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      Free
                    </span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setSidebarPracticeOpen((open) => !open)}
                    aria-label="Toggle practice modes"
                    aria-expanded={sidebarPracticeOpen}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-white hover:text-indigo-700"
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${
                        sidebarPracticeOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {sidebarPracticeOpen && (
                  <div className="space-y-0.5 border-t border-slate-200/70 px-2 py-1.5">
                    {practiceMenu.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          to={item.to}
                          onClick={closeMenus}
                          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-white hover:text-indigo-700"
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                          <span className="truncate">{item.compactLabel}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {mainNavigation
                .filter((item) => item.to)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.label}
                      to={item.to as string}
                      onClick={closeMenus}
                      className={sidebarLinkClass}
                    >
                      {Icon && <Icon className="h-4 w-4 shrink-0" />}
                      <span className="truncate">
                        {item.compactLabel ?? item.label}
                      </span>
                    </NavLink>
                  );
                })}
            </div>

            {/* Sidebar Footer: Clickable User Profile (name & email -> profile) + Sign Out */}
            <div className="shrink-0 border-t border-slate-200 bg-slate-50/60 p-3">
              {!isAuthenticated && !isLoading && (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to={ROUTES.login}
                    state={fromState}
                    onClick={closeMenus}
                    className="rounded-lg border border-slate-300 bg-white py-2 text-center text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    Log In
                  </Link>
                  <Link
                    to={ROUTES.register}
                    state={fromState}
                    onClick={closeMenus}
                    className="rounded-lg bg-indigo-600 py-2 text-center text-xs font-bold text-white transition hover:bg-indigo-700"
                  >
                    Sign Up
                  </Link>
                </div>
              )}

              {isAuthenticated && user && (
                <div className="space-y-1.5">
                  <Link
                    to={ROUTES.profile}
                    onClick={closeMenus}
                    aria-label="Open user profile"
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        className="h-8 w-8 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-[11px] font-bold text-white">
                        {getInitials(user.name)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {user.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {user.email}
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

// --------------------------------------------------
// Account link (desktop dropdown)
// --------------------------------------------------

function AccountLink({
  to,
  onClick,
  icon,
  children,
  roomy = false,
}: {
  to: string | null;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
  roomy?: boolean;
}) {
  if (!to) return null;

  return (
    <Link
      to={to}
      onClick={onClick}
      className={`flex items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 sm:text-sm ${
        roomy ? "py-3" : "py-2"
      }`}
    >
      {icon}
      <span className="truncate">{children}</span>
    </Link>
  );
}
