export const ROUTES = Object.freeze({
  // ==========================================
  // PUBLIC ROUTES
  // ==========================================

  home: "/",

  typingExams: "/typing-exams",
  typingExamPattern: "/typing-exams/:examId",
  typingExamPassages: "/typing-exams/:examId/passages",
  typingWorkspace: "/typing-exams/:examId/type/:passageId",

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
  myAttempts: "/my-attempts",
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

  // ==========================================
  // FALLBACK
  // ==========================================

  notFound: "*",
});
