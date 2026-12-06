import { api } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api.types";

import type {
  CompleteResultViewResponse,
  ExamSpecification,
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

export const typingExamApi = {
  async getTypingExams(): Promise<TypingExam[]> {
    const response = await api.get<ApiResponse<TypingExam[]>>(
      "/api/v1/typing/exams",
    );
    return unwrapArray(response.data).filter(
      (exam) => exam.status === "ACTIVE",
    );
  },

  async getExamSpecification(
    examId: string,
  ): Promise<ExamSpecification | null> {
    const response = await api.get<ApiResponse<ExamSpecification>>(
      `/api/v1/typing/exams/exam-specifications/${encodeURIComponent(examId)}`,
    );
    return unwrapOne(response.data);
  },

  async getExamSpecificationList(examId: string): Promise<ExamSpecification[]> {
    const response = await api.get<ApiResponse<ExamSpecification[]>>(
      "/api/v1/typing/exams/exam-specifications",
      { params: { examId } },
    );
    return unwrapArray(response.data);
  },

  async getExamPassages(examId: string): Promise<TypingPassage[]> {
    const response = await api.get<ApiResponse<TypingPassage[]>>(
      "/api/v1/typing/passages",
      { params: { examId } },
    );
    return unwrapArray(response.data).filter(
      (passage) => passage.status === undefined || passage.status === "ACTIVE",
    );
  },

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
      type?: "incorrect" | "missing" | "extra";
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
