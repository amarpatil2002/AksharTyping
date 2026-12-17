import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { Route, Routes, useLocation, useSearchParams } from "react-router-dom";

import { ROUTES } from "../config/routes";
import {
  AuthModal,
  type AuthModalView,
} from "../../features/auth/components/AuthModal";
import { ProfileProvider } from "../../features/profile/context/Profile.provider";
import type { OtpPurpose } from "../../features/auth/types/auth.types";

import { AuthRouteLayout } from "../../components/layout/AuthRouteLayout";
import { MainLayout } from "../../components/layout/MainLayout";

import { ProtectedRoute } from "../../components/routing/ProtectedRoute";
import { PublicRoute } from "../../components/routing/PublicRoute";
import { GuestOnlyRoute } from "../../components/routing/GuestOnlyRoute";
import { RouteLoading } from "../../components/routing/RouteLoading";
import { PageTransition } from "../../components/routing/PageTransition";
import { useAuthRedirect } from "../../components/routing/useAuthRedirect";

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

// Typing results: dashboard, history, single report
const DashboardPage = lazyNamed(
  () => import("../../features/dashboard/pages/DashboardPage"),
  "DashboardPage",
);
const HistoryPage = lazyNamed(
  () => import("../../features/dashboard/pages/HistoryPage"),
  "HistoryPage",
);
const ResultDetailPage = lazyNamed(
  () => import("../../features/dashboard/pages/ResultDetailPage"),
  "ResultDetailPage",
);

// Profile: ProfilePage must be a NAMED export (export function ProfilePage)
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

// Free typing practice
// PracticePage is a default export, so plain lazy().
const PracticePage = lazy(
  () => import("../../features/typing-practice/pages/PracticePage"),
);

// PracticeWorkspacePage is a NAMED export.
const PracticeWorkspacePage = lazyNamed(
  () => import("../../features/typing-practice/pages/PracticeWorkspacePage"),
  "PracticeWorkspacePage",
);

const ExamGuidePage = lazyNamed(
  () => import("../../features/exam-guide/pages/ExamGuide"),
  "ExamGuidePage",
);
const PricingPage = lazyNamed(
  () => import("../../features/pricing/pages/PricingPage"),
  "PricingPage",
);

const LeaderboardPage = lazyNamed(
  () => import("../../features/leaderboard/pages/LeaderboardPage"),
  "LeaderboardPage",
);

const NotFoundPage = lazyNamed(
  () => import("../../pages/NotFoundPage"),
  "NotFoundPage",
);

// ======================================================
// SMOOTH PAGE LOADING
// ======================================================

function preloadTypingPages() {
  void import("../../features/typing-exam/pages/TypingExamsPage");
  void import("../../features/typing-exam/pages/ExamDetailsPage");
  void import("../../features/typing-exam/pages/TypingWorkspacePage");
  void import("../../features/typing-exam/pages/TypingResultPage");
  void import("../../features/typing-exam/pages/TypingResultAnalyticsPage");
  void import("../../features/exam-guide/pages/ExamGuide");
  void import("../../features/pricing/pages/PricingPage");
  void import("../../features/leaderboard/pages/LeaderboardPage");
  // free typing practice
  void import("../../features/typing-practice/pages/PracticePage");
  void import("../../features/typing-practice/pages/PracticeWorkspacePage");
  // logged-in pages
  void import("../../features/dashboard/pages/DashboardPage");
  void import("../../features/profile/pages/ProfilePage");
}

// ======================================================
// MODAL AUTH ROUTE WRAPPER
// Renders AuthModal whenever a user or ProtectedRoute visits
// /login, /register, /verify-otp, /forgot-password, or /reset-password directly.
// ======================================================

function ModalAuthRoute({ view }: { view: AuthModalView }) {
  const { afterClose } = useAuthRedirect();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const state = location.state as {
    email?: string;
    message?: string;
    purpose?: OtpPurpose;
    from?: string;
  } | null;

  const resetToken = searchParams.get("token")?.trim() ?? "";

  return (
    <AuthModal
      open={true}
      initialView={view}
      initialEmail={state?.email ?? ""}
      initialMessage={state?.message ?? ""}
      resetToken={resetToken}
      initialPurpose={state?.purpose}
      onClose={afterClose}
    />
  );
}

// ======================================================
// ROUTES
// ======================================================

export function AppRoutes() {
  // Download the main pages in the background after first paint.
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
    };
    if (w.requestIdleCallback) w.requestIdleCallback(preloadTypingPages);
    else setTimeout(preloadTypingPages, 1500);
  }, []);

  return (
    <ProfileProvider>
      {/* Last-resort boundary for routes that sit outside any layout. */}
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          {/* ==============================================
              1. MAIN SHELL (navbar)
          =============================================== */}
          <Route element={<MainLayout />}>
            {/* ---- 1a. LANDING: visitors only.
                Logged-in users go straight to the dashboard. ---- */}
            <Route element={<GuestOnlyRoute />}>
              <Route path={ROUTES.home} element={<LandingPage />} />
            </Route>

            {/* ---- 1b. OPEN TO EVERYONE (before AND after login) ---- */}
            <Route path={ROUTES.typingExams} element={<TypingExamsPage />} />
            <Route
              path={ROUTES.typingExamPattern}
              element={<ExamDetailsPage />}
            />
            <Route path={ROUTES.typingResult} element={<TypingResultPage />} />
            <Route
              path={ROUTES.typingResultAnalytics}
              element={<TypingResultAnalyticsPage />}
            />

            {/* ---- free typing practice (no login needed) ---- */}
            <Route path={ROUTES.practice} element={<PracticePage />} />
            <Route
              path={ROUTES.practiceWorkspace}
              element={<PracticeWorkspacePage />}
            />

            {/* ---- info pages (guest + logged-in) ---- */}
            <Route path={ROUTES.examGuide} element={<ExamGuidePage />} />
            <Route path={ROUTES.pricing} element={<PricingPage />} />
            <Route path={ROUTES.leaderboard} element={<LeaderboardPage />} />

            {/* ---- 1c. LOGGED-IN ONLY (profile + dashboard pages) ---- */}
            <Route element={<ProtectedRoute />}>
              <Route path={ROUTES.profile} element={<ProfilePage />} />
              <Route path={ROUTES.dashboard} element={<DashboardPage />} />
              <Route path={ROUTES.results} element={<HistoryPage />} />
              <Route
                path={ROUTES.resultDetail}
                element={<ResultDetailPage />}
              />
            </Route>

            {/* ---- 1d. NOT FOUND (keeps the navbar) ---- */}
            <Route path={ROUTES.notFound} element={<NotFoundPage />} />
          </Route>

          {/* Typing exam workspace runs without the site navbar. */}
          <Route
            path={ROUTES.typingWorkspace}
            element={
              <PageTransition>
                <TypingWorkspacePage />
              </PageTransition>
            }
          />

          {/* ==============================================
              3. AUTH PAGES (Rendered using Common AuthModal)
          =============================================== */}
          <Route element={<PublicRoute />}>
            <Route element={<AuthRouteLayout />}>
              <Route
                path={ROUTES.login}
                element={<ModalAuthRoute view="login" />}
              />
              <Route
                path={ROUTES.register}
                element={<ModalAuthRoute view="register" />}
              />
              <Route
                path={ROUTES.verifyOtp}
                element={<ModalAuthRoute view="verify_otp" />}
              />
              <Route
                path={ROUTES.forgotPassword}
                element={<ModalAuthRoute view="forgot_password" />}
              />
            </Route>
          </Route>

          {/* Reachable with or without a session: emailed reset links must
              work even if the user is already signed in on this browser */}
          <Route element={<AuthRouteLayout />}>
            <Route
              path={ROUTES.resetPassword}
              element={<ModalAuthRoute view="reset_password" />}
            />
          </Route>
        </Routes>
      </Suspense>
    </ProfileProvider>
  );
}
