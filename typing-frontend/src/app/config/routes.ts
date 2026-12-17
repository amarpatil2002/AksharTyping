export const ROUTES = Object.freeze({
  // ==========================================
  // PUBLIC ROUTES
  // ==========================================

  home: "/",
  examGuide: "/exam-guide",
  pricing: "/pricing",
  leaderboard: "/leaderboard",

  // ==========================================
  // PROFILE ROUTES
  // ==========================================
  profile: "/profile",

  // ==========================================
  // TYPING EXAM ROUTES
  // ==========================================

  typingExams: "/typing-exams",
  typingExamPattern: "/typing-exams/:examId",
  typingWorkspace: "/typing-exams/:examId/type/:passageId",
  typingResult: "/typing-exams/:examId/results/:attemptId",
  typingResultAnalytics: "/typing-exams/:examId/results/:attemptId/analytics",

  // ==========================================
  // FREE TYPING PRACTICE ROUTES
  // ==========================================

  practice: "/practice",
  practiceWorkspace: "/practice/:language/:mode",

  // ==========================================
  // AUTHENTICATION ROUTES
  // ==========================================

  login: "/login",
  register: "/register",
  verifyOtp: "/verify-otp",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",

  // ==========================================
  // PROTECTED ROUTES
  // ==========================================

  dashboard: "/dashboard",
  results: "/results",
  resultDetail: "/results/:id",
  settings: "/settings",

  // ==========================================
  // DYNAMIC URL BUILDERS
  // ==========================================

  typingExam: (examId: string) => `/typing-exams/${encodeURIComponent(examId)}`,

  typingTest: (examId: string, passageId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/type/${encodeURIComponent(passageId)}`,

  typingExamResult: (examId: string, attemptId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}`,

  typingExamAnalytics: (examId: string, attemptId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}/analytics`,

  // `stage` is only used by the "basics" mode (stages 1-5).
  practiceSession: (
    language: string,
    mode: string,
    durationSeconds = 60,
    stage?: number,
  ) =>
    `/practice/${encodeURIComponent(language)}/${encodeURIComponent(mode)}?duration=${durationSeconds}${
      stage ? `&stage=${stage}` : ""
    }`,

  resultById: (id: string) => `/results/${encodeURIComponent(id)}`,

  // ==========================================
  // FALLBACK
  // ==========================================

  notFound: "*",
});
