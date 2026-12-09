// import { lazy, Suspense, type ReactNode } from "react";
// import { Route, Routes } from "react-router-dom";

// import { ROUTES } from "../config/routes";

// import { PublicLayout } from "../../components/layout/PublicLayout";
// import { AuthRouteLayout } from "../../components/layout/AuthRouteLayout";
// import { AppLayout } from "../../components/layout/AppLayout";

// import { ProtectedRoute } from "../../components/routing/ProtectedRoute";
// import { PublicRoute } from "../../components/routing/PublicRoute";
// import { RouteLoading } from "../../components/routing/RouteLoading";

// // ======================================================
// // LAZY PAGE IMPORTS
// // ======================================================

// // -------------------- Landing --------------------

// const LandingPage = lazy(() =>
//   import("../../features/landing/pages/LandingPage").then((m) => ({
//     default: m.LandingPage,
//   })),
// );

// // -------------------- Authentication --------------------

// const LoginPage = lazy(() =>
//   import("../../features/auth/pages/LoginPage").then((m) => ({
//     default: m.LoginPage,
//   })),
// );

// const RegisterPage = lazy(() =>
//   import("../../features/auth/pages/RegisterPage").then((m) => ({
//     default: m.RegisterPage,
//   })),
// );

// const VerifyOtpPage = lazy(() =>
//   import("../../features/auth/pages/VerifyOtpPage").then((m) => ({
//     default: m.VerifyOtpPage,
//   })),
// );

// const ForgotPasswordPage = lazy(() =>
//   import("../../features/auth/pages/ForgotPasswordPage").then((m) => ({
//     default: m.ForgotPasswordPage,
//   })),
// );

// const ResetPasswordPage = lazy(() =>
//   import("../../features/auth/pages/ResetPasswordPage").then((m) => ({
//     default: m.ResetPasswordPage,
//   })),
// );

// // -------------------- Dashboard --------------------

// const DashboardPage = lazy(() =>
//   import("../../features/dashboard/pages/DashboardPage").then((m) => ({
//     default: m.DashboardPage,
//   })),
// );

// // -------------------- Profile --------------------

// const ProfilePage = lazy(() =>
//   import("../../features/profile/pages/ProfilePage").then((m) => ({
//     default: m.ProfilePage,
//   })),
// );

// // -------------------- Typing Exam --------------------

// const TypingExamsPage = lazy(() =>
//   import("../../features/typing-exam/pages/TypingExamsPage").then((m) => ({
//     default: m.TypingExamsPage,
//   })),
// );

// const ExamDetailsPage = lazy(() =>
//   import("../../features/typing-exam/pages/ExamDetailsPage").then((m) => ({
//     default: m.ExamDetailsPage,
//   })),
// );

// const PassageSelectionPage = lazy(() =>
//   import("../../features/typing-exam/pages/PassageSelectionPage").then((m) => ({
//     default: m.PassageSelectionPage,
//   })),
// );

// const TypingWorkspacePage = lazy(() =>
//   import("../../features/typing-exam/pages/TypingWorkspacePage").then((m) => ({
//     default: m.TypingWorkspacePage,
//   })),
// );

// const TypingResultPage = lazy(() =>
//   import("../../features/typing-exam/pages/TypingResultPage").then((m) => ({
//     default: m.TypingResultPage,
//   })),
// );

// const TypingResultAnalyticsPage = lazy(() =>
//   import("../../features/typing-exam/pages/TypingResultAnalyticsPage").then(
//     (m) => ({
//       default: m.TypingResultAnalyticsPage,
//     }),
//   ),
// );

// // -------------------- Practice --------------------

// const PracticePage = lazy(
//   () => import("../../features/practice/pages/PracticePage"),
// );

// // -------------------- Results --------------------

// const ResultsPage = lazy(() =>
//   import("../../features/results/pages/ResultsPage").then((m) => ({
//     default: m.ResultsPage,
//   })),
// );

// // -------------------- Settings --------------------

// const SettingsPage = lazy(() =>
//   import("../../features/settings/pages/SettingsPage").then((m) => ({
//     default: m.SettingsPage,
//   })),
// );

// // -------------------- Error Pages --------------------

// const NotFoundPage = lazy(() =>
//   import("../../pages/NotFoundPage").then((m) => ({
//     default: m.NotFoundPage,
//   })),
// );

// // ======================================================
// // LAZY LOADING WRAPPER
// // ======================================================

// function Lazy({ children }: { children: ReactNode }) {
//   return <Suspense fallback={<RouteLoading />}>{children}</Suspense>;
// }

// // ======================================================
// // APPLICATION ROUTES
// // ======================================================

// export function AppRoutes() {
//   return (
//     <Routes>
//       {/* ==================================================
//           1. PUBLIC ROUTES
//       ================================================== */}

//       <Route element={<PublicLayout />}>
//         {/* Landing */}
//         <Route
//           path={ROUTES.home}
//           element={
//             <Lazy>
//               <LandingPage />
//             </Lazy>
//           }
//         />

//         {/* ==================================================
//           2. PUBLIC WORKSPACE ROUTES

//           Accessible to guests and authenticated users.
//           Uses the distraction-free workspace layout.
//       ================================================== */}

//         {/* Typing exam catalogue */}
//         <Route
//           path={ROUTES.typingExams}
//           element={
//             <Lazy>
//               <TypingExamsPage />
//             </Lazy>
//           }
//         />

//         {/* Exam details and specifications */}
//         <Route
//           path={ROUTES.typingExamPattern}
//           element={
//             <Lazy>
//               <ExamDetailsPage />
//             </Lazy>
//           }
//         />

//         {/* Exam passages */}
//         <Route
//           path={ROUTES.typingExamPassages}
//           element={
//             <Lazy>
//               <PassageSelectionPage />
//             </Lazy>
//           }
//         />

//         <Route
//           path={ROUTES.typingWorkspace}
//           element={
//             <Lazy>
//               <TypingWorkspacePage />
//             </Lazy>
//           }
//         />

//         {/* Typing exam result */}
//         <Route
//           path={ROUTES.typingResult}
//           element={
//             <Lazy>
//               <TypingResultPage />
//             </Lazy>
//           }
//         />

//         <Route
//           path={ROUTES.typingResultAnalytics}
//           element={<TypingResultAnalyticsPage />}
//         />
//       </Route>

//       {/* Practice */}
//       <Route
//         path={ROUTES.practice}
//         element={
//           <Lazy>
//             <PracticePage />
//           </Lazy>
//         }
//       />

//       {/* ==================================================
//           3. AUTHENTICATION ROUTES
//       ================================================== */}

//       <Route element={<PublicRoute />}>
//         <Route element={<AuthRouteLayout />}>
//           <Route
//             path={ROUTES.login}
//             element={
//               <Lazy>
//                 <LoginPage />
//               </Lazy>
//             }
//           />

//           <Route
//             path={ROUTES.register}
//             element={
//               <Lazy>
//                 <RegisterPage />
//               </Lazy>
//             }
//           />

//           <Route
//             path={ROUTES.verifyOtp}
//             element={
//               <Lazy>
//                 <VerifyOtpPage />
//               </Lazy>
//             }
//           />

//           <Route
//             path={ROUTES.forgotPassword}
//             element={
//               <Lazy>
//                 <ForgotPasswordPage />
//               </Lazy>
//             }
//           />

//           <Route
//             path={ROUTES.resetPassword}
//             element={
//               <Lazy>
//                 <ResetPasswordPage />
//               </Lazy>
//             }
//           />
//         </Route>
//       </Route>

//       {/* ==================================================
//           4. PROTECTED ROUTES
//       ================================================== */}

//       <Route element={<ProtectedRoute />}>
//         <Route element={<AppLayout />}>
//           {/* Dashboard */}
//           <Route
//             path={ROUTES.dashboard}
//             element={
//               <Lazy>
//                 <DashboardPage />
//               </Lazy>
//             }
//           />

//           {/* User attempts */}
//           {/* <Route
//             path={ROUTES.myAttempts}
//             element={
//               <Lazy>
//                 <AttemptsPage />
//               </Lazy>
//             }
//           /> */}

//           {/* User results */}
//           <Route
//             path={ROUTES.results}
//             element={
//               <Lazy>
//                 <ResultsPage />
//               </Lazy>
//             }
//           />

//           {/* User settings */}
//           <Route
//             path={ROUTES.settings}
//             element={
//               <Lazy>
//                 <SettingsPage />
//               </Lazy>
//             }
//           />
//         </Route>
//       </Route>

//       {/* ==================================================
//           5. NOT FOUND
//       ================================================== */}

//       <Route
//         path="*"
//         element={
//           <Lazy>
//             <NotFoundPage />
//           </Lazy>
//         }
//       />
//     </Routes>
//   );
// }

import { lazy, Suspense, type ComponentType } from "react";
import { Route, Routes } from "react-router-dom";

import { ROUTES } from "../config/routes";

import { AuthRouteLayout } from "../../components/layout/AuthRouteLayout";
import { MainLayout } from "../../components/layout/MainLayout";

import { ProtectedRoute } from "../../components/routing/ProtectedRoute";
import { PublicRoute } from "../../components/routing/PublicRoute";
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
const ResultsPage = lazyNamed(
  () => import("../../features/results/pages/ResultsPage"),
  "ResultsPage",
);
const SettingsPage = lazyNamed(
  () => import("../../features/settings/pages/SettingsPage"),
  "SettingsPage",
);

const TypingExamsPage = lazyNamed(
  () => import("../../features/typing-exam/pages/TypingExamsPage"),
  "TypingExamsPage",
);
const ExamDetailsPage = lazyNamed(
  () => import("../../features/typing-exam/pages/ExamDetailsPage"),
  "ExamDetailsPage",
);
const PassageSelectionPage = lazyNamed(
  () => import("../../features/typing-exam/pages/PassageSelectionPage"),
  "PassageSelectionPage",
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

const NotFoundPage = lazyNamed(
  () => import("../../pages/NotFoundPage"),
  "NotFoundPage",
);

// ======================================================
// ROUTES
//
//   ACCESS          GUARD            LAYOUT
//   -----------     -------------    -------------
//   everyone        (none)           MainLayout
//   guests only     PublicRoute      AuthRouteLayout
//   logged-in only  ProtectedRoute   MainLayout
//
// The "everyone" and "logged-in only" groups share ONE MainLayout route,
// so the navbar never remounts when a user moves between them.
// ======================================================

export function AppRoutes() {
  return (
    // Last-resort boundary for routes that sit outside any layout (practice).
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        {/* ==============================================
            1. MAIN SHELL (navbar)
        =============================================== */}
        <Route element={<MainLayout />}>
          {/* ---- 1a. OPEN TO EVERYONE (guest + authenticated) ----
              Pages here must NOT assume a user exists. Read auth state
              inside the page (useAuth) to change behaviour, e.g. "Save
              result" vs "Log in to save". */}
          <Route path={ROUTES.home} element={<LandingPage />} />
          <Route path={ROUTES.typingExams} element={<TypingExamsPage />} />
          <Route
            path={ROUTES.typingExamPattern}
            element={<ExamDetailsPage />}
          />
          <Route
            path={ROUTES.typingExamPassages}
            element={<PassageSelectionPage />}
          />
          <Route
            path={ROUTES.typingWorkspace}
            element={<TypingWorkspacePage />}
          />
          <Route path={ROUTES.typingResult} element={<TypingResultPage />} />
          <Route
            path={ROUTES.typingResultAnalytics}
            element={<TypingResultAnalyticsPage />}
          />

          {/* ---- 1b. LOGGED-IN ONLY ---- */}
          <Route element={<ProtectedRoute />}>
            <Route path={ROUTES.dashboard} element={<DashboardPage />} />
            <Route path={ROUTES.profile} element={<ProfilePage />} />
            <Route path={ROUTES.results} element={<ResultsPage />} />
            <Route path={ROUTES.settings} element={<SettingsPage />} />
          </Route>

          {/* ---- 1c. NOT FOUND (keeps the navbar) ---- */}
          <Route path={ROUTES.notFound} element={<NotFoundPage />} />
        </Route>

        {/* ==============================================
            2. PRACTICE (no shell, as before)
            TODO: ROUTES.practiceWorkspace ("/practice/:language/:mode")
            is defined but was never registered, so
            ROUTES.practiceSession(...) links currently hit 404.
            Register it here once you confirm which component renders it.
        =============================================== */}
        <Route path={ROUTES.practice} element={<PracticePage />} />

        {/* ==============================================
            3. AUTH PAGES
        =============================================== */}
        <Route element={<AuthRouteLayout />}>
          {/* guests only - logged-in users are sent back to `from`/dashboard */}
          <Route element={<PublicRoute />}>
            <Route path={ROUTES.login} element={<LoginPage />} />
            <Route path={ROUTES.register} element={<RegisterPage />} />
            <Route path={ROUTES.verifyOtp} element={<VerifyOtpPage />} />
            <Route
              path={ROUTES.forgotPassword}
              element={<ForgotPasswordPage />}
            />
          </Route>

          {/* reachable with or without a session: emailed reset links must
              work even if the user is already signed in on this browser */}
          <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
