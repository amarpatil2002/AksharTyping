// ======================================================
// EXAM
// ======================================================

export interface TypingExam {
  _id: string;
  name: string;
  code: string;
  authority: string;
  post: string;
  language: string;
  examType: "WORD" | "CHARACTER" | "HYBRID" | string;
  durationSeconds: number;
  status: string;
  scope?: "CENTRAL" | "STATE" | string;
  state?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ======================================================
// EXAM SPECIFICATION
// ======================================================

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
  interfaceRules?: Array<{ feature: string; status: string; description: string }>;
  errorCounting?: { decimalPlaces?: number; notes?: string[] };
  categoryLimits?: Array<{ categories: string[]; maximumErrorPercentage: number }>;
  skillTests?: Array<{
    name: string;
    type: string;
    durationSeconds?: number;
    requirements?: Record<string, unknown>;
  }>;
  officialSources?: Array<{ title: string; url: string; type?: string }>;
  faq?: Array<{ question: string; answer: string }>;
  instructions?: string[];
  status?: string;
  exam?: TypingExam;
}

// ======================================================
// PASSAGE
// ======================================================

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

// ======================================================
// RESULT TYPES
// ======================================================

export interface WordCoreResult {
  expectedWords: number;
  typedWords: number;
  correctWords: number;
  incorrectWords: number;
  missingWords: number;
  extraWords: number;
  accuracy: number;
  grossWpm: number;
  correctWpm: number;
  elapsedSeconds: number;
}

export interface CharacterCoreResult {
  expectedCharacters?: number;
  typedCharacters?: number;
  correctCharacters?: number;
  incorrectCharacters?: number;
  missingCharacters?: number;
  extraCharacters?: number;
  accuracy?: number;
  grossCpm?: number;
  correctCpm?: number;
  elapsedSeconds?: number;
}

export interface HybridCoreResult {
  word?: WordCoreResult | null;
  character?: CharacterCoreResult | null;
}

export interface CoreResult {
  word: WordCoreResult | null;
  character: CharacterCoreResult | null;
  hybrid: HybridCoreResult | null;
}

export interface ExamMarks {
  obtained: number | null;
  maximum: number | null;
  percentage?: number | null;
  minimumPassingMarks?: number | null;
  passed: boolean | null;
}

export interface ExamSpeed {
  value: number | null;
  unit: "WPM" | "CPM" | string;
  required: number | null;
  passed: boolean | null;
}

export interface ExamErrorAssessment {
  count?: number;
  allowedCount?: number;
  percentage?: number;
  allowedPercentage?: number;
  correctWords?: number;
  requiredCorrectWords?: number;
  correctWordsPassed?: boolean;
  passed?: boolean;
}

export interface ExamQualification {
  type: string;
  passed: boolean | null;
  status: "QUALIFIED" | "NOT_QUALIFIED" | "NOT_CALCULATED" | string;
  reasons: string[];
  minimumWpm?: number | null;
  minimumCpm?: number | null;
  minimumPassingMarks?: number | null;
  minimumMarks?: number | null;
  speedPassed?: boolean | null;
  marksPassed?: boolean | null;
  errorPassed?: boolean | null;
}

export interface ExamVerification {
  officialCalculationAvailable: boolean;
  reason?: string | null;
}

export interface ExamResult {
  engineId?: string;
  assessmentType: "MARKS_AND_SPEED" | "MARKS_ONLY" | "SPEED_ONLY" | "QUALIFYING_ONLY" | "CUSTOM" | string;
  calculationAvailable: boolean;
  marks: ExamMarks | null;
  speed: ExamSpeed | null;
  qualification: ExamQualification;
  errors?: ExamErrorAssessment | null;
  verification: ExamVerification;
  authority?: string;
  exam?: string;
  post?: string;
  language?: string;
  examType?: "WORD" | "CHARACTER" | "HYBRID" | string;
  policyStatus?: string;
}

export interface TypingResult {
  attemptId: string;
  userId: string | null;
  examId: string;
  passageId: string;
  examType: "WORD" | "CHARACTER" | "HYBRID" | string;
  categoryGroup: "OPEN" | "RESERVED" | null;
  language: string;
  elapsedSeconds: number;
  coreResult: CoreResult;
  examResult?: ExamResult;
  officialResult?: ExamResult;
  isDemo?: boolean;
}

export interface PerformanceTimelineEntry {
  elapsedSeconds: number;
  typedText: string;
}

export interface SubmitAttemptPayload {
  submissionId: string;
  typedText: string;
  performanceTimeline: PerformanceTimelineEntry[];
}

// Compact result returned by POST /attempts/:attemptId/submit.
export interface SubmitResult {
  id: string;
  attemptId: string;
  status: string;
  submittedAt: string;
  elapsedSeconds: number;
  examType: "WORD" | "CHARACTER" | "HYBRID" | string;
  language: string;
  assessmentType: "MARKS_AND_SPEED" | "MARKS_ONLY" | "SPEED_ONLY" | "QUALIFYING_ONLY" | "CUSTOM" | string;
  marks: ExamMarks | null;
  speed: ExamSpeed | null;
  qualification: ExamQualification;
  verification: ExamVerification;
}

export interface SubmitAttemptResponse {
  result: SubmitResult;
  idempotent: boolean;
}

// ======================================================
// RESULT SUMMARY / ANALYTICS / DETAILS
// ======================================================

export interface ResultWordMetrics {
  expectedWords: number;
  typedWords: number;
  correctWords: number;
  incorrectWords: number;
  missingWords: number;
  extraWords: number;
  accuracy: number;
  grossWpm: number;
  correctWpm: number;
}

export interface ResultCoreMetrics {
  word?: ResultWordMetrics | null;
  character?: CharacterCoreResult | null;
  hybrid?: HybridCoreResult | null;
}

export interface ResultErrorCounts {
  words: number;
  characters: number;
  total: number;
}

export interface ResultSummaryMetrics {
  words: {
    expected: number;
    typed: number;
    correct: number;
    incorrect: number;
    missing: number;
    extra: number;
  };
  characters: {
    expected: number;
    typed: number;
    correct: number;
    incorrect: number;
    missing: number;
    extra: number;
  } | null;
  errors: {
    incorrect: ResultErrorCounts;
    missing: ResultErrorCounts;
    extra: ResultErrorCounts;
  };
}

export interface TypingResultSummary {
  attemptId: string;
  resultId: string;
  exam: { id: string; name: string; code: string; type: string };
  passage: { id: string; title: string; language: string };
  submittedAt: string;
  elapsedSeconds: number;
  qualification: ExamQualification;
  coreMetrics: ResultCoreMetrics;
  summary: ResultSummaryMetrics;
  verification: ExamVerification;
  attempt: { id: string; status: string; startedAt: string; submittedAt: string };
  examType: string;
  language: string;
  examPolicy: {
    assessmentType: string;
    speed: ExamSpeed | null;
    errors: ExamErrorAssessment | null;
    marks: ExamMarks | null;
    test: { durationSeconds?: number; passageWords?: number; categoryGroup?: "OPEN" | "RESERVED" | null };
  };
}

export interface AnalyticsTimelinePoint {
  minute: number;
  interval: number;
  startSeconds: number;
  endSeconds: number;
  intervalSeconds: number;
  grossWpm?: number;
  typedWords?: number;
  correctWords?: number;
  incorrectWords?: number;
  correctWpm?: number;
  wordAccuracy?: number;
  accuracy?: number;
}

export interface AnalyticsMetric {
  available: boolean;
  unit?: string;
  data?: Array<Record<string, string | number | undefined>>;
  total?: number;
}

export interface TypingResultAnalytics {
  attemptId: string;
  resultId: string;
  examId: string;
  examType: string;
  elapsedSeconds: number;
  coreMetrics: ResultCoreMetrics;
  summary: ResultSummaryMetrics;
  analytics: {
    metricType: string;
    speedTimeline: AnalyticsTimelinePoint[];
    intervalSeconds: number;
    highestWpm: number | null;
    averageWpm: number | null;
    highestCpm: number | null;
    averageCpm: number | null;
    averageAccuracy: number | null;
    averageWordAccuracy: number | null;
    averageCharacterAccuracy: number | null;
    available: boolean;
    lowestWpm?: number | null;
  };
  charts: {
    speedTrend: AnalyticsMetric;
    accuracyTrend: AnalyticsMetric;
    typingVolume: AnalyticsMetric;
    correctVsIncorrect: AnalyticsMetric;
    errorBreakdown: AnalyticsMetric;
    accuracyBreakdown: AnalyticsMetric;
    speedDistribution: AnalyticsMetric;
    intervalPerformance: AnalyticsMetric;
    speedSummary: {
      available: boolean;
      unit: string;
      average: number | null;
      highest: number | null;
      lowest: number | null;
    };
  };
  insights: {
    fastestInterval: Record<string, unknown> | null;
    slowestInterval: Record<string, unknown> | null;
    accuracyTrend: string | null;
  };
}

export interface StoredTypingAnalytics {
  attemptId: string;
  resultId: string;
  analytics: TypingResultAnalytics["analytics"];
}

export interface TypingResultDetails {
  attemptId: string;
  type: "incorrect" | "missing" | "extra";
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
  };
  records: Array<{
    unit: "WORD" | "CHARACTER";
    type: "incorrect" | "missing" | "extra";
    index: number;
    expected: string | null;
    typed: string | null;
  }>;
}

export interface CompleteResultViewResponse {
  attemptId: string;
  completed?: boolean;
  [key: string]: unknown;
}

// ======================================================
// START ATTEMPT
// ======================================================

export interface StartAttemptPayload {
  examId: string;
  passageId: string;
  categoryGroup?: "OPEN" | "RESERVED";
}

export interface StartAttemptResponse {
  attemptId?: string;
  guestAccessToken?: string;
  examId?: string;
  passageId?: string;
  startedAt?: string;
  durationSeconds?: number;
  categoryGroup?: "OPEN" | "RESERVED" | null;
  [key: string]: unknown;
}
