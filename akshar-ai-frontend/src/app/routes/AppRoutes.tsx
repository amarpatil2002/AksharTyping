import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";

import { ROUTES } from "../config/routes";

import { PublicLayout } from "../../components/layout/PublicLayout";
import { AuthRouteLayout } from "../../components/layout/AuthRouteLayout";
import { AppLayout } from "../../components/layout/AppLayout";
import { TypingWorkspaceLayout } from "../../components/layout/TypingWorkspaceLayout";

import { ProtectedRoute } from "../../components/routing/ProtectedRoute";
import { PublicRoute } from "../../components/routing/PublicRoute";
import { RouteLoading } from "../../components/routing/RouteLoading";

// ======================================================
// LAZY PAGE IMPORTS
// ======================================================

// -------------------- Landing --------------------

const LandingPage = lazy(() =>
  import("../../features/landing/pages/LandingPage").then((m) => ({
    default: m.LandingPage,
  })),
);

// -------------------- Authentication --------------------

const LoginPage = lazy(() =>
  import("../../features/auth/pages/LoginPage").then((m) => ({
    default: m.LoginPage,
  })),
);

const RegisterPage = lazy(() =>
  import("../../features/auth/pages/RegisterPage").then((m) => ({
    default: m.RegisterPage,
  })),
);

const VerifyOtpPage = lazy(() =>
  import("../../features/auth/pages/VerifyOtpPage").then((m) => ({
    default: m.VerifyOtpPage,
  })),
);

const ForgotPasswordPage = lazy(() =>
  import("../../features/auth/pages/ForgotPasswordPage").then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);

const ResetPasswordPage = lazy(() =>
  import("../../features/auth/pages/ResetPasswordPage").then((m) => ({
    default: m.ResetPasswordPage,
  })),
);

// -------------------- Dashboard --------------------

const DashboardPage = lazy(() =>
  import("../../features/dashboard/pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);

// -------------------- Typing Exam --------------------

const TypingExamsPage = lazy(() =>
  import("../../features/typing-exam/pages/TypingExamsPage").then((m) => ({
    default: m.TypingExamsPage,
  })),
);

const ExamDetailsPage = lazy(() =>
  import("../../features/typing-exam/pages/ExamDetailsPage").then((m) => ({
    default: m.ExamDetailsPage,
  })),
);

const PassageSelectionPage = lazy(() =>
  import("../../features/typing-exam/pages/PassageSelectionPage").then((m) => ({
    default: m.PassageSelectionPage,
  })),
);

const TypingWorkspacePage = lazy(() =>
  import("../../features/typing-exam/pages/TypingWorkspacePage").then((m) => ({
    default: m.TypingWorkspacePage,
  })),
);

const TypingResultPage = lazy(() =>
  import("../../features/typing-exam/pages/TypingResultPage").then((m) => ({
    default: m.TypingResultPage,
  })),
);

const TypingResultAnalyticsPage = lazy(() =>
  import("../../features/typing-exam/pages/TypingResultAnalyticsPage").then(
    (m) => ({
      default: m.TypingResultAnalyticsPage,
    }),
  ),
);

// -------------------- Practice --------------------

const PracticePage = lazy(
  () => import("../../features/practice/pages/PracticePage"),
);

const PracticeWorkspaceRoute = lazy(
  () => import("../../features/practice/pages/PracticeWorkspaceRoute"),
);

// -------------------- Attempts --------------------

const AttemptsPage = lazy(() =>
  import("../../features/attempts/pages/AttemptsPage").then((m) => ({
    default: m.AttemptsPage,
  })),
);

// -------------------- Results --------------------

const ResultsPage = lazy(() =>
  import("../../features/results/pages/ResultsPage").then((m) => ({
    default: m.ResultsPage,
  })),
);

// -------------------- Settings --------------------

const SettingsPage = lazy(() =>
  import("../../features/settings/pages/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);

// -------------------- Error Pages --------------------

const NotFoundPage = lazy(() =>
  import("../../pages/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);

// ======================================================
// LAZY LOADING WRAPPER
// ======================================================

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteLoading />}>{children}</Suspense>;
}

// ======================================================
// APPLICATION ROUTES
// ======================================================

export function AppRoutes() {
  return (
    <Routes>
      {/* ==================================================
          1. PUBLIC ROUTES
      ================================================== */}

      <Route element={<PublicLayout />}>
        {/* Landing */}
        <Route
          path={ROUTES.home}
          element={
            <Lazy>
              <LandingPage />
            </Lazy>
          }
        />

        {/* Typing exam catalogue */}
        <Route
          path={ROUTES.typingExams}
          element={
            <Lazy>
              <TypingExamsPage />
            </Lazy>
          }
        />

        {/* Exam details and specifications */}
        <Route
          path={ROUTES.typingExamPattern}
          element={
            <Lazy>
              <ExamDetailsPage />
            </Lazy>
          }
        />

        {/* Exam passages */}
        <Route
          path={ROUTES.typingExamPassages}
          element={
            <Lazy>
              <PassageSelectionPage />
            </Lazy>
          }
        />

        {/* Practice */}
        <Route
          path={ROUTES.practice}
          element={
            <Lazy>
              <PracticePage />
            </Lazy>
          }
        />
      </Route>

      {/* ==================================================
          2. PUBLIC WORKSPACE ROUTES

          Accessible to guests and authenticated users.
          Uses the distraction-free workspace layout.
      ================================================== */}

      <Route element={<TypingWorkspaceLayout />}>
        {/* Practice workspace */}
        <Route
          path={ROUTES.practiceWorkspace}
          element={
            <Lazy>
              <PracticeWorkspaceRoute />
            </Lazy>
          }
        />

        {/* Typing workspace */}
        <Route
          path={ROUTES.typingWorkspace}
          element={
            <Lazy>
              <TypingWorkspacePage />
            </Lazy>
          }
        />

        {/* Typing exam result */}
        <Route
          path={ROUTES.typingResult}
          element={
            <Lazy>
              <TypingResultPage />
            </Lazy>
          }
        />

        <Route
          path={ROUTES.typingResultAnalytics}
          element={<TypingResultAnalyticsPage />}
        />
      </Route>

      {/* ==================================================
          3. AUTHENTICATION ROUTES
      ================================================== */}

      <Route element={<PublicRoute />}>
        <Route element={<AuthRouteLayout />}>
          <Route
            path={ROUTES.login}
            element={
              <Lazy>
                <LoginPage />
              </Lazy>
            }
          />

          <Route
            path={ROUTES.register}
            element={
              <Lazy>
                <RegisterPage />
              </Lazy>
            }
          />

          <Route
            path={ROUTES.verifyOtp}
            element={
              <Lazy>
                <VerifyOtpPage />
              </Lazy>
            }
          />

          <Route
            path={ROUTES.forgotPassword}
            element={
              <Lazy>
                <ForgotPasswordPage />
              </Lazy>
            }
          />

          <Route
            path={ROUTES.resetPassword}
            element={
              <Lazy>
                <ResetPasswordPage />
              </Lazy>
            }
          />
        </Route>
      </Route>

      {/* ==================================================
          4. PROTECTED ROUTES
      ================================================== */}

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          {/* Dashboard */}
          <Route
            path={ROUTES.dashboard}
            element={
              <Lazy>
                <DashboardPage />
              </Lazy>
            }
          />

          {/* User attempts */}
          <Route
            path={ROUTES.myAttempts}
            element={
              <Lazy>
                <AttemptsPage />
              </Lazy>
            }
          />

          {/* User results */}
          <Route
            path={ROUTES.results}
            element={
              <Lazy>
                <ResultsPage />
              </Lazy>
            }
          />

          {/* User settings */}
          <Route
            path={ROUTES.settings}
            element={
              <Lazy>
                <SettingsPage />
              </Lazy>
            }
          />
        </Route>
      </Route>

      {/* ==================================================
          5. NOT FOUND
      ================================================== */}

      <Route
        path="*"
        element={
          <Lazy>
            <NotFoundPage />
          </Lazy>
        }
      />
    </Routes>
  );
}
