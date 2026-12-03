import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { ROUTES } from "../config/routes";
import { AppLayout } from "../../components/layout/AppLayout";
import { ProtectedRoute } from "../../components/routing/ProtectedRoute";
import { PublicRoute } from "../../components/routing/PublicRoute";
import { RouteLoading } from "../../components/routing/RouteLoading";

const LandingPage = lazy(() => import("../../features/landing/pages/LandingPage").then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import("../../features/auth/pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import("../../features/auth/pages/RegisterPage").then((m) => ({ default: m.RegisterPage })));
const VerifyOtpPage = lazy(() => import("../../features/auth/pages/VerifyOtpPage").then((m) => ({ default: m.VerifyOtpPage })));
const ForgotPasswordPage = lazy(() => import("../../features/auth/pages/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("../../features/auth/pages/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })));
const DashboardPage = lazy(() => import("../../features/dashboard/pages/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const ExamsPage = lazy(() => import("../../features/typing-exam/pages/ExamsPage").then((m) => ({ default: m.ExamsPage })));
const ExamPlaceholderPage = lazy(() => import("../../features/typing-exam/pages/ExamPlaceholderPage").then((m) => ({ default: m.ExamPlaceholderPage })));
const AttemptsPage = lazy(() => import("../../features/attempts/pages/AttemptsPage").then((m) => ({ default: m.AttemptsPage })));
const ResultsPage = lazy(() => import("../../features/results/pages/ResultsPage").then((m) => ({ default: m.ResultsPage })));
const SettingsPage = lazy(() => import("../../features/settings/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const NotFoundPage = lazy(() => import("../../pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })));

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteLoading />}>{children}</Suspense>;
}

export function AppRoutes() {
  return <Routes>
    <Route element={<PublicRoute />}><Route path={ROUTES.home} element={<Lazy><LandingPage /></Lazy>} />
      <Route path={ROUTES.login} element={<Lazy><LoginPage /></Lazy>} />
      <Route path={ROUTES.register} element={<Lazy><RegisterPage /></Lazy>} />
      <Route path={ROUTES.verifyOtp} element={<Lazy><VerifyOtpPage /></Lazy>} />
      <Route path={ROUTES.forgotPassword} element={<Lazy><ForgotPasswordPage /></Lazy>} />
      <Route path={ROUTES.resetPassword} element={<Lazy><ResetPasswordPage /></Lazy>} />
    </Route>
    <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route path={ROUTES.dashboard} element={<Lazy><DashboardPage /></Lazy>} />
        <Route path={ROUTES.typingExams} element={<Lazy><ExamsPage /></Lazy>} />
        <Route path={ROUTES.typingExamPattern} element={<Lazy><ExamPlaceholderPage /></Lazy>} />
        <Route path={ROUTES.myAttempts} element={<Lazy><AttemptsPage /></Lazy>} />
        <Route path={ROUTES.results} element={<Lazy><ResultsPage /></Lazy>} />
        <Route path={ROUTES.settings} element={<Lazy><SettingsPage /></Lazy>} />
      </Route>
    </Route>
    <Route path={ROUTES.notFound} element={<Lazy><NotFoundPage /></Lazy>} />
  </Routes>;
}
