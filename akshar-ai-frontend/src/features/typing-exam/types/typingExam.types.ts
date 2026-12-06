export type ExamScope = "CENTRAL" | "STATE" | string;

export type ExamType = "WORD" | "CHARACTER" | "HYBRID" | string;

export type AssessmentType =
  | "MARKS_AND_SPEED"
  | "MARKS_ONLY"
  | "SPEED_ONLY"
  | "QUALIFYING_ONLY"
  | "CUSTOM"
  | string;

export type QualificationStatus =
  | "QUALIFIED"
  | "NOT_QUALIFIED"
  | "NOT_CALCULATED"
  | string;

export type CategoryGroup = "OPEN" | "RESERVED";

export type ErrorUnit = "WPM" | "CPM" | string;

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
  examType: ExamType;
  durationSeconds: number;
  status: string;
  scope?: ExamScope;
  state?: string;
  createdAt?: string;
  updatedAt?: string;
}

// ======================================================
// EXAM SPECIFICATIONS
// ======================================================

export interface SpeedRequirement {
  post?: string;
  language?: string;
  testType?: string;
  speed?: {
    value?: number;
    unit?: string;
  };
  durationSeconds?: number;
  passage?: {
    value?: number;
    unit?: string;
  };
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
  faq?: Array<{
    question: string;
    answer: string;
  }>;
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
// CORE ERROR DETAILS
// ======================================================

export interface WordErrorItem {
  index: number;
  word: string;
  expected?: string;
  actual?: string;
  [key: string]: unknown;
}

export interface CharacterErrorItem {
  index: number;
  character?: string;
  expected?: string;
  actual?: string;
  [key: string]: unknown;
}

export interface CoreErrors {
  incorrect?: WordErrorItem[];
  missing?: WordErrorItem[];
  extra?: WordErrorItem[];
  substitutions?: CharacterErrorItem[];
  omissions?: CharacterErrorItem[];
  insertions?: CharacterErrorItem[];
  transpositions?: CharacterErrorItem[];
  [key: string]: unknown;
}

// ======================================================
// WORD CORE RESULT
// ======================================================

export interface WordCoreResult {
  expectedWords: number;
  typedWords: number;
  correctWords: number;
  incorrectWords: number;
  missingWords: number;
  extraWords: number;

  errors?: CoreErrors;

  accuracy: number;
  grossWpm: number;
  correctWpm: number;
  elapsedSeconds: number;

  [key: string]: unknown;
}

// ======================================================
// CHARACTER CORE RESULT
// ======================================================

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

  errors?: CoreErrors;

  [key: string]: unknown;
}

// ======================================================
// HYBRID CORE RESULT
// ======================================================

export interface HybridCoreResult {
  word?: WordCoreResult | null;
  character?: CharacterCoreResult | null;

  [key: string]: unknown;
}

// ======================================================
// CORE RESULT
// ======================================================

export interface CoreResult {
  word: WordCoreResult | null;
  character: CharacterCoreResult | null;
  hybrid: HybridCoreResult | null;

  [key: string]: unknown;
}

// ======================================================
// EXAM MARKS
// ======================================================

export interface ExamMarks {
  obtained: number | null;
  maximum: number | null;
  percentage?: number | null;
  minimumPassingMarks?: number | null;
  passed: boolean | null;

  [key: string]: unknown;
}

// ======================================================
// EXAM SPEED
// ======================================================

export interface ExamSpeed {
  value: number | null;
  unit: ErrorUnit;
  required: number | null;
  passed: boolean | null;

  [key: string]: unknown;
}

// ======================================================
// EXAM ERROR ASSESSMENT
// ======================================================

export interface ExamErrorAssessment {
  count?: number;
  allowedCount?: number;
  percentage?: number;
  allowedPercentage?: number;

  correctWords?: number;
  requiredCorrectWords?: number;
  correctWordsPassed?: boolean;

  passed?: boolean;

  [key: string]: unknown;
}

// ======================================================
// QUALIFICATION
// ======================================================

export interface ExamQualification {
  type: string;
  passed: boolean | null;
  status: QualificationStatus;
  reasons: string[];

  minimumWpm?: number | null;
  minimumCpm?: number | null;
  minimumPassingMarks?: number | null;
  minimumMarks?: number | null;

  speedPassed?: boolean | null;
  marksPassed?: boolean | null;
  errorPassed?: boolean | null;

  [key: string]: unknown;
}

// ======================================================
// VERIFICATION
// ======================================================

export interface ExamVerification {
  officialCalculationAvailable: boolean;
  reason?: string | null;

  [key: string]: unknown;
}

// ======================================================
// EXAM CALCULATION METADATA
// ======================================================

export interface ExamCalculation {
  applicationCalculationAvailable?: boolean;
  officialCalculationAvailable?: boolean;
  formulaType?: string | null;
  expression?: string | null;
  calculatedAt?: string | null;
  verificationNote?: string | null;

  [key: string]: unknown;
}

// ======================================================
// EXAM TEST CONFIGURATION
// ======================================================

export interface ExamTestDetails {
  durationSeconds?: number;
  passageWords?: number;
  categoryGroup?: CategoryGroup | null;

  [key: string]: unknown;
}

// ======================================================
// OFFICIAL SOURCE
// ======================================================

export interface OfficialSource {
  title?: string;
  url?: string;
  type?: string;

  [key: string]: unknown;
}

// ======================================================
// EXAM-SPECIFIC RESULT
// ======================================================

export interface ExamResult {
  engineId?: string;

  assessmentType: AssessmentType;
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
  examType?: ExamType;
  policyStatus?: string;

  test?: ExamTestDetails;
  officialSource?: OfficialSource;

  calculation?: ExamCalculation;

  [key: string]: unknown;
}

// ======================================================
// COMPLETE TYPING RESULT
// ======================================================

export interface TypingAnalyticsPoint {
  minute: number;
  interval: number;
  startSeconds: number;
  endSeconds: number;
  intervalSeconds: number;
  typedWords?: number;
  correctWords?: number;
  incorrectWords?: number;
  grossWpm?: number;
  correctWpm?: number;
  wordAccuracy?: number;
  typedCharacters?: number;
  correctCharacters?: number;
  incorrectCharacters?: number;
  grossCpm?: number;
  correctCpm?: number;
  characterAccuracy?: number;
  accuracy?: number;
}

export interface TypingAnalytics {
  available: boolean;
  intervalSeconds: number;
  metricType: "WPM" | "CPM" | "WPM_AND_CPM";
  speedTimeline: TypingAnalyticsPoint[];
  highestWpm?: number | null;
  averageWpm?: number | null;
  highestCpm?: number | null;
  averageCpm?: number | null;
  averageAccuracy?: number | null;
  averageWordAccuracy?: number | null;
  averageCharacterAccuracy?: number | null;
}

export interface TypingResult {
  attemptId: string;
  userId: string | null;

  examId: string;
  passageId: string;

  examType: ExamType;
  categoryGroup: CategoryGroup | null;
  language: string;

  elapsedSeconds: number;

  coreResult: CoreResult;

  analytics?: TypingAnalytics;

  examResult?: ExamResult;

  // Backward compatibility with older response formats.
  officialResult?: ExamResult;

  isDemo?: boolean;

  createdAt?: string;
  updatedAt?: string;

  [key: string]: unknown;
}

// ======================================================
// API ENVELOPE
// ======================================================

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

// Existing API response alias.
export type ApiResponse<T> = ApiEnvelope<T>;

// ======================================================
// START ATTEMPT
// ======================================================

export interface StartAttemptPayload {
  examId: string;
  passageId: string;
  categoryGroup?: CategoryGroup;
}

export interface StartAttemptResponse {
  attemptId?: string;
  guestAccessToken?: string;
  examId?: string;
  passageId?: string;
  startedAt?: string;
  durationSeconds?: number;
  categoryGroup?: CategoryGroup | null;

  [key: string]: unknown;
}

// ======================================================
// SUBMIT ATTEMPT
// ======================================================

export interface SubmitAttemptPayload {
  submissionId: string;
  typedText: string;
  performanceTimeline?: Array<{
    elapsedSeconds: number;
    typedText: string;
  }>;
}

export interface SubmitAttemptResponse {
  submissionId?: string;
  result: TypingResult;
  idempotent?: boolean;

  [key: string]: unknown;
}
