import { api } from "../../../shared/api/axios";
import type { ApiResponse } from "../../../shared/types/api.types";

import type {
  CompleteResultViewResponse,
  CreateCustomPassagePayload,
  CustomPassageListParams,
  CustomPassageListResult,
  DetailErrorType,
  DetailUnit,
  ExamSpecificationDetail,
  ExamStartData,
  ExamWithSpecification,
  PassagePagination,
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

const BASE_PATH = "/api/v1/typing";
const EXAMS_PATH = `${BASE_PATH}/exams`;
const CUSTOM_PASSAGES_PATH = `${BASE_PATH}/custom-passages`;

const attemptPath = (attemptId: string) =>
  `${BASE_PATH}/${encodeURIComponent(attemptId)}`;

// Guest demo attempts rely on an httpOnly cookie, so every attempt call sends credentials.
const withCreds = { withCredentials: true } as const;

export interface ResultDetailsParams {
  page?: number;
  limit?: number;
  // The API returns WORD and CHARACTER records together for this type.
  type?: DetailErrorType;
  // Optional. Needs backend support; the result page filters by unit itself.
  unit?: DetailUnit;
}

// The list endpoint returns { success, message, data: [...], pagination }.
type CustomPassageListEnvelope = ApiResponse<TypingPassage[]> & {
  pagination?: PassagePagination;
};

// The create endpoint may return a trimmed document with `id` instead of `_id`.
type CreatedPassage = Partial<TypingPassage> & { id?: string };

export const typingExamApi = {
  // Plain exam documents. Used by the workspace for the exam duration.
  async getTypingExams(): Promise<TypingExam[]> {
    const response = await api.get<ApiResponse<TypingExam[]>>(EXAMS_PATH);
    return unwrapArray(response.data).filter(
      (exam) => exam.status === "ACTIVE",
    );
  },

  // One active exam document (exam details page).
  async getExamDetails(examId: string): Promise<TypingExam> {
    const response = await api.get<ApiResponse<TypingExam>>(
      `${EXAMS_PATH}/exam-details/${encodeURIComponent(examId)}`,
    );
    return unwrapOne(response.data);
  },

  // Every exam with its summary specification, in ONE request (exam list page).
  async getExamSpecificationList(): Promise<ExamWithSpecification[]> {
    const response = await api.get<ApiResponse<ExamWithSpecification[]>>(
      `${EXAMS_PATH}/exam-specifications`,
    );
    return unwrapArray(response.data);
  },

  // One exam with its full specification and timing.
  async getExamSpecification(examId: string): Promise<ExamSpecificationDetail> {
    const response = await api.get<ApiResponse<ExamSpecificationDetail>>(
      `${EXAMS_PATH}/exam-specifications/${encodeURIComponent(examId)}`,
    );
    return unwrapOne(response.data);
  },

  // Official (SYSTEM) passages only. Custom passages come from getCustomPassages.
  async getExamPassages(examId: string): Promise<TypingPassage[]> {
    const response = await api.get<ApiResponse<TypingPassage[]>>(
      `${BASE_PATH}/passages`,
      { params: { examId } },
    );
    return unwrapArray(response.data).filter(
      (passage) =>
        (passage.status === undefined || passage.status === "ACTIVE") &&
        passage.source !== "USER",
    );
  },

  // Exam details page: specification and passages load in parallel.
  async getExamStartData(examId: string): Promise<ExamStartData> {
    const [detail, passages] = await Promise.all([
      typingExamApi.getExamSpecification(examId),
      typingExamApi.getExamPassages(examId),
    ]);
    return { ...detail, passages };
  },

  // ----------------------------------------------------
  // CUSTOM PASSAGES (logged-in users only)
  // ----------------------------------------------------

  // examId given   -> custom passages of that exam
  // examId omitted -> all custom passages of the user
  async getCustomPassages(
    params: CustomPassageListParams = {},
  ): Promise<CustomPassageListResult> {
    const response = await api.get<CustomPassageListEnvelope>(
      CUSTOM_PASSAGES_PATH,
      { params },
    );
    const body = response.data;
    return {
      items: Array.isArray(body.data) ? body.data : [],
      pagination: body.pagination ?? null,
    };
  },

  async createCustomPassage(
    payload: CreateCustomPassagePayload,
  ): Promise<TypingPassage> {
    const response = await api.post<ApiResponse<CreatedPassage>>(
      CUSTOM_PASSAGES_PATH,
      payload,
    );
    const created = unwrapOne(response.data);

    // Fill anything the create response leaves out, so the card renders at once.
    return {
      source: "USER",
      guestAccess: false,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
      ...payload,
      language: created.language ?? "",
      ...created,
      _id: created._id ?? created.id ?? "",
    } as TypingPassage;
  },

  async deleteCustomPassage(passageId: string): Promise<void> {
    await api.delete(
      `${CUSTOM_PASSAGES_PATH}/${encodeURIComponent(passageId)}`,
    );
  },

  // ----------------------------------------------------
  // ATTEMPTS AND RESULTS (unchanged)
  // ----------------------------------------------------

  // One endpoint handles guest demo and authenticated attempts.
  // The backend determines access from authentication and passage.guestAccess.
  async startAttempt(
    payload: StartAttemptPayload,
  ): Promise<StartAttemptResponse> {
    const response = await api.post<ApiResponse<StartAttemptResponse>>(
      `${BASE_PATH}/attempts/start`,
      payload,
      withCreds,
    );
    return unwrapOne(response.data);
  },

  // Returns { result, idempotent }. result.coreMetrics carries word, character,
  // keystrokes, counting and mistakes.
  async submitAttempt(
    attemptId: string,
    payload: SubmitAttemptPayload,
  ): Promise<SubmitAttemptResponse> {
    const response = await api.post<ApiResponse<SubmitAttemptResponse>>(
      `${BASE_PATH}/attempts/${encodeURIComponent(attemptId)}/submit`,
      payload,
      withCreds,
    );
    return unwrapOne(response.data);
  },

  async getAttempt(attemptId: string): Promise<Record<string, unknown>> {
    const response = await api.get<ApiResponse<Record<string, unknown>>>(
      `${BASE_PATH}/attempts/${encodeURIComponent(attemptId)}`,
      withCreds,
    );
    return unwrapOne(response.data);
  },

  async getResultSummary(
    attemptId: string,
  ): Promise<{ result: TypingResultSummary }> {
    const response = await api.get<
      ApiResponse<{ result: TypingResultSummary }>
    >(`${attemptPath(attemptId)}/result`, withCreds);
    return unwrapOne(response.data);
  },

  async getResultAnalytics(
    attemptId: string,
  ): Promise<{ analytics: TypingResultAnalytics }> {
    const response = await api.get<
      ApiResponse<{ analytics: TypingResultAnalytics }>
    >(`${attemptPath(attemptId)}/analytics`, withCreds);
    return unwrapOne(response.data);
  },

  // Flat stored analytics: { attemptId, resultId, analytics }.
  async getStoredResultAnalytics(
    attemptId: string,
  ): Promise<StoredTypingAnalytics> {
    const response = await api.get<ApiResponse<StoredTypingAnalytics>>(
      `${attemptPath(attemptId)}/stored-analytics`,
      withCreds,
    );
    return unwrapOne(response.data);
  },

  // Paged error records: { attemptId, type, pagination, records }.
  async getResultDetails(
    attemptId: string,
    params: ResultDetailsParams = {},
  ): Promise<TypingResultDetails> {
    const response = await api.get<ApiResponse<TypingResultDetails>>(
      `${attemptPath(attemptId)}/detail-result`,
      { params, ...withCreds },
    );
    return unwrapOne(response.data);
  },

  async completeResultView(
    attemptId: string,
  ): Promise<CompleteResultViewResponse> {
    const response = await api.post<ApiResponse<CompleteResultViewResponse>>(
      `${BASE_PATH}/result/${encodeURIComponent(attemptId)}/complete`,
      {},
      withCreds,
    );
    return unwrapOne(response.data);
  },
};
