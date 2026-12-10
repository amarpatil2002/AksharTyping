import { api } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api.types";

import type {
  CompleteResultViewResponse,
  DetailErrorType,
  DetailUnit,
  ExamSpecificationDetail,
  ExamStartData,
  ExamWithSpecification,
  StartAttemptPayload,
  StartAttemptResponse,
  StoredTypingAnalytics,
  SubmitAttemptPayload,
  SubmitAttemptResponse,
  TypingExam,
  TypingPassage,
  TypingResultAnalytics,
  TypingResultDetails,
  TypingResultSummary,
} from "../types/typingExam.types";

function unwrapArray<T>(response: ApiResponse<T[]>): T[] {
  return Array.isArray(response.data) ? response.data : [];
}

function unwrapOne<T>(response: ApiResponse<T>): T {
  return response.data;
}

// Optional abort signal (React Query passes one) so stale requests are cancelled.
type RequestOptions = { signal?: AbortSignal };

const EXAMS_PATH = "/api/v1/typing/exams";

export const typingExamApi = {
  // ----------------------------------------------------
  // Exams
  // ----------------------------------------------------

  // All active exams (plain exam documents).
  async getTypingExams(options: RequestOptions = {}): Promise<TypingExam[]> {
    const response = await api.get<ApiResponse<TypingExam[]>>(EXAMS_PATH, {
      signal: options.signal,
    });
    return unwrapArray(response.data).filter(
      (exam) => exam.status === "ACTIVE",
    );
  },

  // One exam document.
  async getTypingExam(
    examId: string,
    options: RequestOptions = {},
  ): Promise<TypingExam> {
    const response = await api.get<ApiResponse<TypingExam>>(
      `${EXAMS_PATH}/${encodeURIComponent(examId)}`,
      { signal: options.signal },
    );
    return unwrapOne(response.data);
  },

  // ----------------------------------------------------
  // Exam specifications
  // ----------------------------------------------------

  // Every exam with its summary specification, in ONE request.
  // Use this for the exam list / cards instead of getTypingExams.
  async getExamSpecificationList(
    options: RequestOptions = {},
  ): Promise<ExamWithSpecification[]> {
    const response = await api.get<ApiResponse<ExamWithSpecification[]>>(
      `${EXAMS_PATH}/exam-specifications`,
      { signal: options.signal },
    );
    return unwrapArray(response.data);
  },

  // One exam with its full specification and timing.
  async getExamSpecification(
    examId: string,
    options: RequestOptions = {},
  ): Promise<ExamSpecificationDetail> {
    const response = await api.get<ApiResponse<ExamSpecificationDetail>>(
      `${EXAMS_PATH}/exam-specifications/${encodeURIComponent(examId)}`,
      { signal: options.signal },
    );
    return unwrapOne(response.data);
  },

  // ----------------------------------------------------
  // Passages
  // ----------------------------------------------------

  async getExamPassages(
    examId: string,
    options: RequestOptions = {},
  ): Promise<TypingPassage[]> {
    const response = await api.get<ApiResponse<TypingPassage[]>>(
      "/api/v1/typing/passages",
      { params: { examId }, signal: options.signal },
    );
    return unwrapArray(response.data).filter(
      (passage) => passage.status === undefined || passage.status === "ACTIVE",
    );
  },

  // ----------------------------------------------------
  // Exam page: specification + passages in parallel (no waterfall).
  // ----------------------------------------------------

  async getExamStartData(
    examId: string,
    options: RequestOptions = {},
  ): Promise<ExamStartData> {
    const [detail, passages] = await Promise.all([
      typingExamApi.getExamSpecification(examId, options),
      typingExamApi.getExamPassages(examId, options),
    ]);
    return { ...detail, passages };
  },

  // ----------------------------------------------------
  // Attempts and results (unchanged)
  // ----------------------------------------------------

  // One endpoint handles guest demo and authenticated attempts.
  // The backend determines access from authentication and passage.guestAccess.
  async startAttempt(
    payload: StartAttemptPayload,
  ): Promise<StartAttemptResponse> {
    const response = await api.post<ApiResponse<StartAttemptResponse>>(
      "/api/v1/typing/attempts/start",
      payload,
      { withCredentials: true },
    );
    return unwrapOne(response.data);
  },

  async submitAttempt(
    attemptId: string,
    payload: SubmitAttemptPayload,
  ): Promise<SubmitAttemptResponse> {
    const response = await api.post<ApiResponse<SubmitAttemptResponse>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}/submit`,
      payload,
      { withCredentials: true },
    );
    return unwrapOne(response.data);
  },

  async getAttempt(attemptId: string): Promise<Record<string, unknown>> {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `/api/v1/typing/attempts/${encodeURIComponent(attemptId)}`,
      { withCredentials: true },
    );
    return unwrapOne(response.data);
  },

  async getResultSummary(
    attemptId: string,
  ): Promise<{ result: TypingResultSummary }> {
    const response = await api.get<
      ApiResponse<{ result: TypingResultSummary }>
    >(`/api/v1/typing/${encodeURIComponent(attemptId)}/result`, {
      withCredentials: true,
    });
    return unwrapOne(response.data);
  },

  async getResultAnalytics(
    attemptId: string,
  ): Promise<{ analytics: TypingResultAnalytics }> {
    const response = await api.get<
      ApiResponse<{ analytics: TypingResultAnalytics }>
    >(`/api/v1/typing/${encodeURIComponent(attemptId)}/analytics`, {
      withCredentials: true,
    });
    return unwrapOne(response.data);
  },

  async getStoredResultAnalytics(
    attemptId: string,
  ): Promise<StoredTypingAnalytics> {
    const response = await api.get<ApiResponse<StoredTypingAnalytics>>(
      `/api/v1/typing/${encodeURIComponent(attemptId)}/stored-analytics`,
      { withCredentials: true },
    );
    return unwrapOne(response.data);
  },

  async getResultDetails(
    attemptId: string,
    params: {
      page?: number;
      limit?: number;
      type?: DetailErrorType;
      // Optional. Needs backend support; the result page filters by unit itself.
      unit?: DetailUnit;
    } = {},
  ): Promise<TypingResultDetails> {
    const response = await api.get<ApiResponse<TypingResultDetails>>(
      `/api/v1/typing/${encodeURIComponent(attemptId)}/detail-result`,
      { params, withCredentials: true },
    );
    return unwrapOne(response.data);
  },

  async completeResultView(
    attemptId: string,
  ): Promise<CompleteResultViewResponse> {
    const response = await api.post<ApiResponse<CompleteResultViewResponse>>(
      `/api/v1/typing/result/${encodeURIComponent(attemptId)}/complete`,
      {},
      { withCredentials: true },
    );
    return unwrapOne(response.data);
  },
};
