import { ArrowLeft, CircleAlert, type LucideIcon } from "lucide-react";
import type { PropsWithChildren, ReactNode } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "../../app/config/routes";

/**
 * Shared shell for every auth page (login, register, verify OTP, ...).
 * The card lives here, so pages only render <AuthHeader />, their form
 * and an <AuthFooter />.
 */
export function AuthLayout({ children }: PropsWithChildren) {
  return (
    <main className="auth-shell relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-indigo-50/70 to-sky-50 px-4 py-8">
      {/* soft background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-28 h-80 w-80 rounded-full bg-sky-200/50 blur-3xl"
      />

      <div className="relative w-full max-w-md">
        <Link
          to={ROUTES.home}
          className="group mb-4 inline-flex items-center gap-2 rounded-lg px-1 py-1 text-sm font-semibold text-slate-500 transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Back to home
        </Link>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18),0_8px_20px_-8px_rgba(37,99,235,0.12)] sm:p-8">
          {/* top accent bar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-600 via-sky-400 to-indigo-600"
          />
          {children}
        </div>

        <p className="mt-5 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Akshar AI
        </p>
      </div>
    </main>
  );
}

/**
 * Same heading block for every auth page: icon badge, small pill,
 * title and subtitle.
 */
export function AuthHeader({
  icon: Icon,
  eyebrow,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-600/30">
          <Icon className="h-5 w-5" />
        </span>

        <span className="rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          {eyebrow}
        </span>
      </div>

      <h2 className="mt-5 text-2xl font-black tracking-tight text-slate-950">
        {title}
      </h2>
      <p className="mt-1.5 text-sm leading-6 text-slate-500">{subtitle}</p>
    </div>
  );
}

/**
 * Same bottom strip for every auth page ("Don't have an account?" etc).
 */
export function AuthFooter({ children }: { children: ReactNode }) {
  return (
    <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
      {children}
    </p>
  );
}

/**
 * Inline banner for general API errors such as "Invalid email or password."
 * Renders nothing when there is no message.
 */
export function AuthError({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
    >
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
