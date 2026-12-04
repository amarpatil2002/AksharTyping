import { api } from "../../../shared/api/axios";

import type { ApiResponse } from "../../../shared/types/api.types";

import type {
  ExamSpecification,
  TypingExam,
  TypingPassage,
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
};
