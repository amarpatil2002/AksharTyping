export type ExamScope = "CENTRAL" | "STATE" | string;
export type ExamType = "WORD" | "CHARACTER" | "HYBRID" | string;

export interface TypingExam {
  _id: string;
  name: string;
  code: string;
  authority: string;
  post: string;
  language: string;
  examType: ExamType;
  durationSeconds: number;
  status: string;
  scope?: ExamScope;
  state?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SpeedRequirement {
  post?: string;
  language?: string;
  testType?: string;
  speed?: { value?: number; unit?: string };
  durationSeconds?: number;
  passage?: { value?: number; unit?: string };
}

export interface ExamSpecification {
  _id: string;
  examId: string;
  quickFacts?: {
    officialName?: string;
    interface?: string;
    nature?: string;
    errorPrecision?: number;
  };
  speedRequirements?: SpeedRequirement[];
  interfaceRules?: Array<{
    feature: string;
    status: string;
    description: string;
  }>;
  errorCounting?: {
    decimalPlaces?: number;
    notes?: string[];
  };
  categoryLimits?: Array<{
    categories: string[];
    maximumErrorPercentage: number;
  }>;
  skillTests?: Array<{
    name: string;
    type: string;
    durationSeconds?: number;
    requirements?: Record<string, unknown>;
  }>;
  officialSources?: Array<{
    title: string;
    url: string;
    type?: string;
  }>;
  faq?: Array<{ question: string; answer: string }>;
  instructions?: string[];
  status?: string;
  exam?: TypingExam;
}

export interface TypingPassage {
  _id: string;
  examId: string;
  title: string;
  language: string;
  text: string;
  source?: "SYSTEM" | "USER" | string;
  ownerId?: string | null;
  guestAccess?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  wordCount?: number;
}

export interface ApiEnvelope<T> {
  success?: boolean;
  message?: string;
  data: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface StartAttemptPayload {
  examId: string;
  passageId: string;
}

export interface StartAttemptResponse {
  attemptId?: string;
  examId?: string;
  passageId?: string;
  startedAt?: string;
  durationSeconds?: number;
  [key: string]: unknown;
}

export interface SubmitAttemptPayload {
  submissionId: string;
  typedText: string;
}

export interface SubmitAttemptResponse {
  submissionId?: string;
  result?: Record<string, unknown>;
  [key: string]: unknown;
}
