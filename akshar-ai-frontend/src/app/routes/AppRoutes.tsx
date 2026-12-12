import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { Route, Routes } from "react-router-dom";

import { ROUTES } from "../config/routes";

import { AuthRouteLayout } from "../../components/layout/AuthRouteLayout";
import { MainLayout } from "../../components/layout/MainLayout";

import { ProtectedRoute } from "../../components/routing/ProtectedRoute";
import { PublicRoute } from "../../components/routing/PublicRoute";
import { GuestOnlyRoute } from "../../components/routing/GuestOnlyRoute";
import { RouteLoading } from "../../components/routing/RouteLoading";

// ======================================================
// LAZY PAGES
// ======================================================

function lazyNamed<K extends string>(
  load: () => Promise<Record<K, ComponentType>>,
  name: K,
) {
  return lazy(async () => ({ default: (await load())[name] }));
}

const LandingPage = lazyNamed(
  () => import("../../features/landing/pages/LandingPage"),
  "LandingPage",
);

const LoginPage = lazyNamed(
  () => import("../../features/auth/pages/LoginPage"),
  "LoginPage",
);
const RegisterPage = lazyNamed(
  () => import("../../features/auth/pages/RegisterPage"),
  "RegisterPage",
);
const VerifyOtpPage = lazyNamed(
  () => import("../../features/auth/pages/VerifyOtpPage"),
  "VerifyOtpPage",
);
const ForgotPasswordPage = lazyNamed(
  () => import("../../features/auth/pages/ForgotPasswordPage"),
  "ForgotPasswordPage",
);
const ResetPasswordPage = lazyNamed(
  () => import("../../features/auth/pages/ResetPasswordPage"),
  "ResetPasswordPage",
);

const DashboardPage = lazyNamed(
  () => import("../../features/dashboard/pages/DashboardPage"),
  "DashboardPage",
);
const ProfilePage = lazyNamed(
  () => import("../../features/profile/pages/ProfilePage"),
  "ProfilePage",
);

const TypingExamsPage = lazyNamed(
  () => import("../../features/typing-exam/pages/TypingExamsPage"),
  "TypingExamsPage",
);
const ExamDetailsPage = lazyNamed(
  () => import("../../features/typing-exam/pages/ExamDetailsPage"),
  "ExamDetailsPage",
);
const TypingWorkspacePage = lazyNamed(
  () => import("../../features/typing-exam/pages/TypingWorkspacePage"),
  "TypingWorkspacePage",
);
const TypingResultPage = lazyNamed(
  () => import("../../features/typing-exam/pages/TypingResultPage"),
  "TypingResultPage",
);
const TypingResultAnalyticsPage = lazyNamed(
  () => import("../../features/typing-exam/pages/TypingResultAnalyticsPage"),
  "TypingResultAnalyticsPage",
);

// default export, so plain lazy()
const PracticePage = lazy(
  () => import("../../features/practice/pages/PracticePage"),
);

const ExamGuidePage = lazyNamed(
  () => import("../../features/exam-guide/pages/ExamGuide"),
  "ExamGuidePage",
);
const PricingPage = lazyNamed(
  () => import("../../features/pricing/pages/PricingPage"),
  "PricingPage",
);

const NotFoundPage = lazyNamed(
  () => import("../../pages/NotFoundPage"),
  "NotFoundPage",
);

// ======================================================
// SMOOTH PAGE LOADING
//
// Why pages used to "flash": the single <Suspense> at the top of the app
// wrapped the whole <Routes>, so opening a not-yet-downloaded lazy page
// replaced the ENTIRE screen (navbar included) with <RouteLoading />.
//
// Fix: the Suspense + fade now live in MainLayout / AuthRouteLayout (so the
// navbar never disappears), and the main page chunks are preloaded when the
// browser is idle, so they are usually ready before the click.
// ======================================================

function preloadTypingPages() {
  void import("../../features/typing-exam/pages/TypingExamsPage");
  void import("../../features/typing-exam/pages/ExamDetailsPage");
  void import("../../features/typing-exam/pages/TypingWorkspacePage");
  void import("../../features/exam-guide/pages/ExamGuide");
  void import("../../features/pricing/pages/PricingPage");
}

// ======================================================
// ROUTES
//
//   ACCESS            GUARD            LAYOUT
//   ---------------   --------------   ---------------
//   everyone          (none)           MainLayout
//   guests only       PublicRoute      AuthRouteLayout
//   logged-in only    ProtectedRoute   MainLayout
//
// "everyone" = visible BEFORE and AFTER login (typing exams, workspace,
// results, practice). Never wrap these in a guest-only guard, or a logged-in
// user is thrown to the dashboard when opening them.
// ======================================================

export function AppRoutes() {
  // Download the main typing pages in the background after first paint.
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
    };
    if (w.requestIdleCallback) w.requestIdleCallback(preloadTypingPages);
    else setTimeout(preloadTypingPages, 1500);
  }, []);

  return (
    // Last-resort boundary for routes that sit outside any layout (practice).
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        {/* ==============================================
            1. MAIN SHELL (navbar)
        =============================================== */}
        <Route element={<MainLayout />}>
          {/* ---- 1a. LANDING: visitors only.
              Logged-in users go straight to the dashboard.
              To show the landing page to everyone, move this route into 1b. */}
          <Route element={<GuestOnlyRoute />}>
            <Route path={ROUTES.home} element={<LandingPage />} />
          </Route>

          {/* ---- 1b. OPEN TO EVERYONE (before AND after login) ----
              Pages here must NOT assume a user exists. Read auth state
              inside the page (useAuth) to change behaviour. */}
          <Route path={ROUTES.typingExams} element={<TypingExamsPage />} />
          <Route
            path={ROUTES.typingExamPattern}
            element={<ExamDetailsPage />}
          />
          <Route path={ROUTES.typingResult} element={<TypingResultPage />} />
          <Route path={ROUTES.practice} element={<PracticePage />} />
          <Route
            path={ROUTES.typingResultAnalytics}
            element={<TypingResultAnalyticsPage />}
          />

          {/* ---- info pages (guest + logged-in) ---- */}
          <Route path={ROUTES.examGuide} element={<ExamGuidePage />} />
          <Route path={ROUTES.pricing} element={<PricingPage />} />

          {/* ---- 1c. LOGGED-IN ONLY ---- */}
          <Route element={<ProtectedRoute />}>
            <Route path={ROUTES.dashboard} element={<DashboardPage />} />
            <Route path={ROUTES.profile} element={<ProfilePage />} />
            {/* <Route path={ROUTES.results} element={<ResultsPage />} />
            <Route path={ROUTES.settings} element={<SettingsPage />} /> */}
          </Route>

          {/* ---- 1d. NOT FOUND (keeps the navbar) ---- */}
          <Route path={ROUTES.notFound} element={<NotFoundPage />} />
        </Route>

        {/* Typing exam workspace runs without the site navbar. */}
        <Route path={ROUTES.typingWorkspace} element={<TypingWorkspacePage />} />

        {/* ==============================================
            3. AUTH PAGES
        =============================================== */}
        {/* guests only. PublicRoute is OUTSIDE the layout, so a logged-in user
            never sees the auth layout flash before the redirect. */}
        <Route element={<PublicRoute />}>
          <Route element={<AuthRouteLayout />}>
            <Route path={ROUTES.login} element={<LoginPage />} />
            <Route path={ROUTES.register} element={<RegisterPage />} />
            <Route path={ROUTES.verifyOtp} element={<VerifyOtpPage />} />
            <Route
              path={ROUTES.forgotPassword}
              element={<ForgotPasswordPage />}
            />
          </Route>
        </Route>

        {/* reachable with or without a session: emailed reset links must
            work even if the user is already signed in on this browser */}
        <Route element={<AuthRouteLayout />}>
          <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
