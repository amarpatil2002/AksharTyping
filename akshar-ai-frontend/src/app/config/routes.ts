export const ROUTES = Object.freeze({
  // ==========================================
  // PUBLIC ROUTES
  // ==========================================

  home: "/",

  // ==========================================
  // PROFILE ROUTES
  // ==========================================
  profile: "/profile",

  // ==========================================
  // TYPING EXAM ROUTES
  // ==========================================

  typingExams: "/typing-exams",
  typingExamPattern: "/typing-exams/:examId",
  typingExamPassages: "/typing-exams/:examId/passages",
  typingWorkspace: "/typing-exams/:examId/type/:passageId",
  typingResult: "/typing-exams/:examId/results/:attemptId",
  typingResultAnalytics: "/typing-exams/:examId/results/:attemptId/analytics",

  // Practice routes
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
  settings: "/settings",

  // ==========================================
  // DYNAMIC URL BUILDERS
  // ==========================================

  typingExam: (examId: string) => `/typing-exams/${encodeURIComponent(examId)}`,

  typingExamPassageList: (examId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/passages`,

  typingTest: (examId: string, passageId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/type/${encodeURIComponent(passageId)}`,

  typingExamResult: (examId: string, attemptId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}`,

  typingExamAnalytics: (examId: string, attemptId: string) =>
    `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}/analytics`,

  practiceSession: (language: string, mode: string, durationSeconds = 60) =>
    `/practice/${encodeURIComponent(language)}/${encodeURIComponent(mode)}?duration=${durationSeconds}`,

  // ==========================================
  // FALLBACK
  // ==========================================

  notFound: "*",
});
