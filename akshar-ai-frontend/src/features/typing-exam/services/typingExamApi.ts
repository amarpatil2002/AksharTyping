import { api } from "../../../shared/api/axios";

import type { ApiResponse } from "../../../shared/types/api.types";

import type {
  ExamSpecification,
  StartAttemptPayload,
  StartAttemptResponse,
  SubmitAttemptPayload,
  SubmitAttemptResponse,
  TypingExam,
  TypingPassage,
  TypingResult,
} from "../types/typingExam.types";

// ======================================================
// RESPONSE HELPERS
// ======================================================

function unwrapArray<T>(response: ApiResponse<T[]>): T[] {
  return Array.isArray(response.data) ? response.data : [];
}

function unwrapOne<T>(response: ApiResponse<T>): T {
  return response.data;
}

function demoTokenStorageKey(attemptId: string): string {
  return `typing-demo-token:${attemptId}`;
}

function demoHeaders(attemptId: string): Record<string, string> {
  const token = sessionStorage.getItem(demoTokenStorageKey(attemptId));
  return token ? { "x-demo-access-token": token } : {};
}

// ======================================================
// TYPING EXAM API
// ======================================================

export const typingExamApi = {
  // ----------------------------------------------------
  // 1. GET ALL ACTIVE TYPING EXAMS
  // GET /api/v1/typing/exams
  // ----------------------------------------------------

  async getTypingExams(): Promise<TypingExam[]> {
    const response = await api.get<ApiResponse<TypingExam[]>>(
      "/api/v1/typing/exams",
    );

    return unwrapArray(response.data).filter(
      (exam) => exam.status === "ACTIVE",
    );
  },

  // ----------------------------------------------------
  // 2. GET EXAM SPECIFICATION DETAILS
  // GET /api/v1/typing/exams/exam-specifications/:examId
  // ----------------------------------------------------

  async getExamSpecification(
    examId: string,
  ): Promise<ExamSpecification | null> {
    const response = await api.get<ApiResponse<ExamSpecification>>(
      `/api/v1/typing/exams/exam-specifications/${encodeURIComponent(examId)}`,
    );

    return unwrapOne(response.data);
  },

  // ----------------------------------------------------
  // 3. GET EXAM SPECIFICATION LIST
  // GET /api/v1/typing/exams/exam-specifications?examId=
  // ----------------------------------------------------

  async getExamSpecificationList(examId: string): Promise<ExamSpecification[]> {
    const response = await api.get<ApiResponse<ExamSpecification[]>>(
      "/api/v1/typing/exams/exam-specifications",
      {
        params: { examId },
      },
    );

    return unwrapArray(response.data);
  },

  // ----------------------------------------------------
  // 4. GET EXAM-SPECIFIC PASSAGES
  // GET /api/v1/typing/passages?examId=
  // ----------------------------------------------------

  async getExamPassages(examId: string): Promise<TypingPassage[]> {
    const response = await api.get<ApiResponse<TypingPassage[]>>(
      "/api/v1/typing/passages",
      {
        params: { examId },
      },
    );

    return unwrapArray(response.data).filter(
      (passage) => passage.status === undefined || passage.status === "ACTIVE",
    );
  },

  // ====================================================
  // 5. START DEMO ATTEMPT
  // POST /api/v1/typing/attempts/demo/start
  // Guest and authenticated users
  // ====================================================

  async startDemoAttempt(
    payload: StartAttemptPayload,
  ): Promise<StartAttemptResponse> {
    const response = await api.post<ApiResponse<StartAttemptResponse>>(
      "/api/v1/typing/demo/start",
      payload,
    );

    const result = unwrapOne(response.data);
    if (result.attemptId && result.guestAccessToken) {
      sessionStorage.setItem(
        demoTokenStorageKey(result.attemptId),
        result.guestAccessToken,
      );
    }
    return result;
  },

  // ====================================================
  // 6. START ACTUAL TYPING ATTEMPT
  // POST /api/v1/typing/attempts/start
  // Authentication required
  // ====================================================

  async startAttempt(
    payload: StartAttemptPayload,
  ): Promise<StartAttemptResponse> {
    const response = await api.post<ApiResponse<StartAttemptResponse>>(
      "/api/v1/typing/attempts/start",
      payload,
    );

    return unwrapOne(response.data);
  },

  // ====================================================
  // 7. SUBMIT TYPING ATTEMPT
  // POST /api/v1/typing/attempts/submit
  // ====================================================

  async submitAttempt(
    attemptId: string,
    payload: SubmitAttemptPayload,
  ): Promise<SubmitAttemptResponse> {
    const response = await api.post<ApiResponse<SubmitAttemptResponse>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}/submit`,
      payload,
      { headers: demoHeaders(attemptId) },
    );

    return unwrapOne(response.data);
  },

  async getAttempt(attemptId: string) {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}`,
      { headers: demoHeaders(attemptId) },
    );
    return unwrapOne(response.data);
  },

  async getResult(attemptId: string): Promise<{ result: TypingResult }> {
    const response = await api.get<ApiResponse<{ result: TypingResult }>>(
      `/api/v1/typing/results/${encodeURIComponent(attemptId)}`,
      { headers: demoHeaders(attemptId) },
    );
    return unwrapOne(response.data);
  },

  async getResultSummary(attemptId: string) {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}/result`,
      { headers: demoHeaders(attemptId) },
    );
    return unwrapOne(response.data);
  },

  async getResultAnalytics(attemptId: string) {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `/api/v1/typing/results/${encodeURIComponent(attemptId)}/analytics`,
      { headers: demoHeaders(attemptId) },
    );
    return unwrapOne(response.data);
  },

  async getStoredResultAnalytics(attemptId: string) {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}/result/analytics`,
      { headers: demoHeaders(attemptId) },
    );
    return unwrapOne(response.data);
  },

  async getResultDetails(
    attemptId: string,
    params: { page?: number; limit?: number; type?: "incorrect" | "missing" | "extra" } = {},
  ) {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}/result/details`,
      { headers: demoHeaders(attemptId), params },
    );
    return unwrapOne(response.data);
  },
};
