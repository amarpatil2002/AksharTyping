import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Target,
  Trophy,
  User,
  X,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";
import { useAuth } from "../../features/auth/context/useAuth";

type MenuItem = {
  label: string;
  description: string;
  href: string;
  icon: typeof Target;
};

const examItems: MenuItem[] = [
  {
    label: "Find Your Exam",
    description: "Find the typing exam you are preparing for",
    href: "/exams",
    icon: Target,
  },
  {
    label: "Exam Patterns",
    description: "Check speed, duration and qualification rules",
    href: "/exams?view=patterns",
    icon: ClipboardCheck,
  },
  {
    label: "Upcoming Exams",
    description: "Explore upcoming typing opportunities",
    href: "/exams?filter=upcoming",
    icon: Trophy,
  },
];

const practiceItems: MenuItem[] = [
  {
    label: "Exam Practice",
    description: "Practice using exam-specific passages",
    href: "/practice",
    icon: ClipboardCheck,
  },
  {
    label: "Quick Practice",
    description: "Start a typing session immediately",
    href: "/practice/quick",
    icon: Zap,
  },
  {
    label: "Custom Practice",
    description: "Create your own typing session",
    href: "/practice/custom",
    icon: BookOpen,
  },
];

const progressItems: MenuItem[] = [
  {
    label: "My Progress",
    description: "See your preparation at a glance",
    href: "/progress",
    icon: LayoutDashboard,
  },
  {
    label: "Speed & Accuracy",
    description: "Track your typing performance",
    href: "/progress/speed",
    icon: Zap,
  },
  {
    label: "Mistake Analysis",
    description: "Understand what you need to improve",
    href: "/progress/mistakes",
    icon: Target,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);

  if (!parts[0]) {
    return "AI";
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function MegaMenu({
  label,
  items,
  open,
  onToggle,
}: {
  label: string;
  items: MenuItem[];
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={[
          "flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold transition",
          open
            ? "bg-slate-100 text-slate-950"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-950",
        ].join(" ")}
      >
        {label}

        <ChevronDown
          className={[
            "h-3.5 w-3.5 transition-transform duration-200",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div className="absolute left-1/2 top-[calc(100%+14px)] z-50 w-[410px] -translate-x-1/2 rounded-3xl border border-slate-200 bg-white p-2 shadow-[0_24px_70px_rgba(15,23,42,0.14)]">
          <div className="px-4 pb-3 pt-3">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600">
              Akshar AI
            </p>

            <p className="mt-1 text-xs font-medium text-slate-500">
              Continue your preparation.
            </p>
          </div>

          <div className="space-y-1">
            {items.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className="group flex items-center gap-3 rounded-2xl p-3 transition hover:bg-slate-50"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition group-hover:border-blue-200 group-hover:bg-blue-50 group-hover:text-blue-600">
                    <Icon className="h-4 w-4" />
                  </span>

                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-slate-900 transition group-hover:text-blue-700">
                      {item.label}
                    </span>

                    <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                      {item.description}
                    </span>
                  </span>

                  <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600" />
                </Link>
              );
            })}
          </div>

          <div className="mt-2 border-t border-slate-100 p-2">
            <Link
              to="/exams"
              className="flex items-center justify-between rounded-2xl bg-slate-950 px-4 py-3 text-xs font-black text-white transition hover:bg-slate-800"
            >
              <span>Browse all exams</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function UserMenu({
  name,
  email,
  role,
  open,
  onToggle,
  onLogout,
}: {
  name: string;
  email: string;
  role: string;
  open: boolean;
  onToggle: () => void;
  onLogout: () => void;
}) {
  const initials = getInitials(name);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label="Open account menu"
        className={[
          "flex items-center gap-2 rounded-2xl border px-2 py-1.5 transition",
          open
            ? "border-slate-300 bg-slate-50"
            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
        ].join(" ")}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-[11px] font-black text-white">
          {initials}
        </span>

        <span className="hidden max-w-[130px] text-left xl:block">
          <span className="block truncate text-xs font-black text-slate-900">
            {name}
          </span>

          <span className="mt-0.5 block text-[10px] font-semibold text-slate-400">
            {role || "Student"}
          </span>
        </span>

        <ChevronDown
          className={[
            "mr-1 h-3.5 w-3.5 text-slate-400 transition-transform",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+12px)] z-50 w-[310px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_70px_rgba(15,23,42,0.15)]">
          <div className="bg-slate-950 p-5 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-sm font-black">
                {initials}
              </span>

              <div className="min-w-0">
                <p className="truncate text-sm font-black">{name}</p>

                <p className="mt-1 truncate text-xs text-slate-400">{email}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-slate-300">
                {role || "Student"}
              </span>

              <span className="flex items-center gap-1 text-[10px] font-bold text-orange-300">
                <Flame className="h-3.5 w-3.5" />
                Keep practicing
              </span>
            </div>
          </div>

          <div className="p-2">
            <Link
              to={ROUTES.dashboard}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
            >
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>

            <Link
              to="/progress"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
            >
              <Trophy className="h-4 w-4" />
              My Progress
            </Link>

            <Link
              to={ROUTES.myAttempts}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
            >
              <ClipboardCheck className="h-4 w-4" />
              My Attempts
            </Link>

            <Link
              to={ROUTES.results}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
            >
              <Target className="h-4 w-4" />
              Results
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
            >
              <User className="h-4 w-4" />
              Profile
            </Link>

            <Link
              to={ROUTES.settings}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
            >
              <Settings className="h-4 w-4" />
              Settings
            </Link>

            <div className="my-2 border-t border-slate-100" />

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Navbar() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const isAuthenticated = status === "authenticated" && Boolean(user);

  function closeMenus() {
    setMobileOpen(false);
    setActiveMenu(null);
    setUserMenuOpen(false);
  }

  function toggleMenu(menu: string) {
    setActiveMenu((current) => (current === menu ? null : menu));
    setUserMenuOpen(false);
  }

  async function handleLogout() {
    closeMenus();

    await logout();

    navigate(ROUTES.home, {
      replace: true,
    });
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
      {/* Phase strip */}
      <div className="hidden border-b border-slate-800 bg-slate-950 sm:block">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-center px-4">
          <p className="flex items-center gap-2 text-[10px] font-bold tracking-wide text-slate-300">
            <span className="rounded-full bg-blue-600/20 px-2 py-0.5 text-[9px] font-black text-blue-300">
              PHASE 1
            </span>

            <span>Core typing practice is free.</span>

            <span className="text-slate-600">•</span>

            <Link
              to="/exams"
              className="font-black text-white underline decoration-blue-500 underline-offset-2 transition hover:text-blue-300"
            >
              Start preparing
            </Link>
          </p>
        </div>
      </div>

      {/* Main navbar */}
      <div className="mx-auto flex h-[72px] max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to={ROUTES.home}
          onClick={closeMenus}
          className="group flex shrink-0 items-center gap-2.5"
        >
          <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white shadow-lg shadow-slate-950/10 transition group-hover:-rotate-3">
            <span className="absolute inset-[5px] rounded-lg border border-blue-500/40" />
            <span className="relative text-sm font-black">A</span>
          </span>

          <span className="text-[18px] font-black tracking-[-0.04em] text-slate-950">
            Akshar<span className="text-blue-600"> AI</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav className="ml-8 hidden items-center gap-1 lg:flex">
          <MegaMenu
            label="Exams"
            items={examItems}
            open={activeMenu === "exams"}
            onToggle={() => toggleMenu("exams")}
          />

          <MegaMenu
            label="Practice"
            items={practiceItems}
            open={activeMenu === "practice"}
            onToggle={() => toggleMenu("practice")}
          />

          <MegaMenu
            label="Progress"
            items={progressItems}
            open={activeMenu === "progress"}
            onToggle={() => toggleMenu("progress")}
          />

          <NavLink
            to="/learn"
            className={({ isActive }) =>
              [
                "rounded-xl px-3 py-2 text-sm font-bold transition",
                isActive
                  ? "bg-slate-100 text-slate-950"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-950",
              ].join(" ")
            }
          >
            Learn
          </NavLink>
        </nav>

        {/* Right side */}
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          {!isAuthenticated ? (
            <>
              <Link
                to="/pricing"
                className="rounded-xl px-3 py-2 text-sm font-bold text-slate-500 transition hover:text-slate-950"
              >
                Pricing
              </Link>

              <NavLink
                to={ROUTES.login}
                className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
              >
                Log in
              </NavLink>

              <NavLink
                to={ROUTES.register}
                className="group flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-black text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
              >
                Start preparing
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </NavLink>
            </>
          ) : (
            <>
              <Link
                to="/exams"
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-black text-blue-700 transition hover:bg-blue-50"
              >
                <Target className="h-4 w-4" />
                Find an exam
              </Link>

              <div className="border-l border-slate-200 pl-3">
                <UserMenu
                  name={user?.name ?? "Student"}
                  email={user?.email ?? ""}
                  role={user?.role ?? "Student"}
                  open={userMenuOpen}
                  onToggle={() => {
                    setUserMenuOpen((current) => !current);
                    setActiveMenu(null);
                  }}
                  onLogout={handleLogout}
                />
              </div>
            </>
          )}
        </div>

        {/* Mobile button */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen((current) => !current);
            setActiveMenu(null);
            setUserMenuOpen(false);
          }}
          aria-label="Toggle navigation"
          aria-expanded={mobileOpen}
          className="ml-auto rounded-xl border border-slate-200 p-2.5 text-slate-700 transition hover:bg-slate-50 lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile navigation */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white lg:hidden">
          <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
            <div className="space-y-1">
              <Link
                to="/exams"
                onClick={closeMenus}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-black text-slate-800 transition hover:bg-blue-50 hover:text-blue-700"
              >
                <span className="flex items-center gap-3">
                  <Target className="h-4 w-4" />
                  Exams
                </span>

                <ArrowRight className="h-4 w-4 text-slate-300" />
              </Link>

              <Link
                to="/practice"
                onClick={closeMenus}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-black text-slate-800 transition hover:bg-blue-50 hover:text-blue-700"
              >
                <span className="flex items-center gap-3">
                  <Zap className="h-4 w-4" />
                  Practice
                </span>

                <ArrowRight className="h-4 w-4 text-slate-300" />
              </Link>

              <Link
                to="/progress"
                onClick={closeMenus}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-black text-slate-800 transition hover:bg-blue-50 hover:text-blue-700"
              >
                <span className="flex items-center gap-3">
                  <Trophy className="h-4 w-4" />
                  Progress
                </span>

                <ArrowRight className="h-4 w-4 text-slate-300" />
              </Link>

              <Link
                to="/learn"
                onClick={closeMenus}
                className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-black text-slate-800 transition hover:bg-blue-50 hover:text-blue-700"
              >
                <span className="flex items-center gap-3">
                  <BookOpen className="h-4 w-4" />
                  Learn
                </span>

                <ArrowRight className="h-4 w-4 text-slate-300" />
              </Link>
            </div>

            {!isAuthenticated && (
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
                <Link
                  to={ROUTES.login}
                  onClick={closeMenus}
                  className="rounded-2xl border border-slate-200 py-3 text-center text-sm font-black text-slate-700"
                >
                  Log in
                </Link>

                <Link
                  to={ROUTES.register}
                  onClick={closeMenus}
                  className="rounded-2xl bg-blue-600 py-3 text-center text-sm font-black text-white"
                >
                  Start free
                </Link>
              </div>
            )}

            {isAuthenticated && user && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="rounded-3xl bg-slate-950 p-4 text-white">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-xs font-black">
                      {getInitials(user.name)}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-black">{user.name}</p>

                      <p className="truncate text-xs text-slate-400">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link
                      to={ROUTES.dashboard}
                      onClick={closeMenus}
                      className="rounded-xl bg-white/10 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-white/15"
                    >
                      Dashboard
                    </Link>

                    <Link
                      to="/progress"
                      onClick={closeMenus}
                      className="rounded-xl bg-white/10 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-white/15"
                    >
                      Progress
                    </Link>

                    <Link
                      to="/profile"
                      onClick={closeMenus}
                      className="rounded-xl bg-white/10 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-white/15"
                    >
                      Profile
                    </Link>

                    <Link
                      to={ROUTES.settings}
                      onClick={closeMenus}
                      className="rounded-xl bg-white/10 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-white/15"
                    >
                      Settings
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 px-3 py-2.5 text-xs font-black text-red-300 transition hover:bg-red-500/20"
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
