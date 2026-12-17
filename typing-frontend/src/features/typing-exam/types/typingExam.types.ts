// ======================================================
// EXAM
// ======================================================

export interface TextMetadata {
  language: string;
  script: string;
  inputMethod: string;
  // Layouts the exam allows, e.g. ["QWERTY"] or ["KRUTI_DEV", "DEVLYS"].
  keyboardLayouts: string[];
  unicodeNormalization?: string;
  font: string | null;
}

// How keystrokes are counted for this exam (returned by the exam list / exam details APIs).
export interface KeystrokeRules {
  unit: "CODE_POINT" | "GRAPHEME" | (string & {});
  countSpaces: boolean;
  countEnter: boolean;
  countDigits: boolean;
  countPunctuation: boolean;
  ignoreZeroWidth: boolean;
  keystrokesPerWord: number;
  // Only present when the exam sets them.
  countShift?: boolean;
  keyCosts?: Array<{ layout: string; sequence: string; presses: number }>;
}

// Full exam document: GET /typing/exams and GET /typing/exams/exam-details/:examId
export interface TypingExam {
  _id: string;
  name: string;
  code: string;
  authority: string;
  post: string;
  // Not returned by the exam APIs; use textMetadata.language.
  language?: string;
  examType: "WORD" | "CHARACTER" | "HYBRID" | string;
  durationSeconds: number;
  status: string;
  scope?: "CENTRAL" | "STATE" | string;
  state?: string;
  textMetadata?: TextMetadata;
  keystrokeRules?: KeystrokeRules;
  createdAt?: string;
  updatedAt?: string;
}

// Exam fields embedded in the exam-specification APIs
// (no status / language / timestamps; language is in textMetadata).
export type ExamSummary = Pick<
  TypingExam,
  | "_id"
  | "name"
  | "code"
  | "authority"
  | "post"
  | "examType"
  | "durationSeconds"
  | "scope"
  | "state"
> & { textMetadata: TextMetadata };

// ======================================================
// EXAM SPECIFICATION
// ======================================================

export type TestKind = "WORD" | "CHARACTER" | "HYBRID" | (string & {});
export type SpeedUnit =
  | "WPM"
  | "KDPH"
  | "CPM"
  | "CHARACTERS_PER_MINUTE"
  | (string & {});
export type SpeedPurpose =
  | "QUALIFYING_SPEED"
  | "FULL_MARKS_BENCHMARK"
  | (string & {});
export type QualificationMode =
  | "QUALIFYING_ONLY"
  | "MARKS_BASED"
  | "BOTH"
  | (string & {});
export type InterfaceRuleStatus =
  | "REQUIRED"
  | "ALLOWED"
  | "NOT_ALLOWED"
  | "OPTIONAL"
  | (string & {});

export interface SpeedRequirement {
  post: string | null;
  language: string;
  testType: TestKind | null;
  // QUALIFYING_SPEED = pass speed.
  // FULL_MARKS_BENCHMARK = speed for full marks, NOT a pass mark.
  purpose: SpeedPurpose;
  speed: { value: number; unit: SpeedUnit };
  durationSeconds: number | null;
  passage: { value: number | null; unit: string | null };
  description: string | null;
}

export interface ExamQuickFacts {
  officialName: string | null;
  description: string | null;
  examLevel: string | null;
  nature: string | null;
  totalDurationSeconds: number | null;
  // Extra time for scribe / Divyang candidates, added to the total.
  compensatoryTimeSeconds: number | null;
  maximumMarks: number | null;
  minimumPassingMarks: number | null;
  language: string | null;
  testType: TestKind | null;
}

export interface ExamSpecificationSection {
  name: string;
  type: TestKind | "OTHER";
  sequence: number;
  durationSeconds: number | null;
  maximumMarks: number | null;
  description: string | null;
}

export interface ExamScoring {
  enabled: boolean;
  maximumMarks: number | null;
  minimumPassingMarks: number | null;
  marksPerCorrectWord: number | null;
  marksPerCorrectCharacter: number | null;
  formula: string | null;
  formulaDescription: string | null;
  calculationSteps: string[];
  example: {
    correctWords: number | null;
    correctCharacters: number | null;
    marksPerCorrectWord: number | null;
    marksPerCorrectCharacter: number | null;
    deductedMarks: number | null;
    calculatedMarks: number | null;
    explanation: string | null;
  };
  roundingMethod: "NONE" | "ROUND" | "FLOOR" | "CEIL";
  decimalPlaces: number;
  notes: string[];
}

export interface ExamErrorCounting {
  method: string | null;
  fullMistakes: string[];
  halfMistakes: string[];
  formula: string | null;
  formulaDescription: string | null;
  decimalPlaces: number;
  notes: string[];
}

export interface ExamQualificationRules {
  mode: QualificationMode | null;
  minimumSpeed: { value: number | null; unit: string | null };
  minimumCorrectWords: number | null;
  minimumAccuracyPercentage: number | null;
  maximumErrorPercentage: number | null;
  minimumMarks: number | null;
  categoryLimits: Array<{
    category: string;
    minimumMarks: number | null;
    maximumErrorPercentage: number | null;
    description: string | null;
  }>;
  formula: string | null;
  description: string | null;
  notes: string[];
}

// Full specification: GET /typing/exams/exam-specifications/:examId
export interface ExamSpecification {
  examId: string;
  quickFacts: ExamQuickFacts;
  typingRules: {
    charactersPerWord: number | null;
    passageWordCount: number | null;
    keyboardLayout: string | null;
    fontFamily: string | null;
  };
  testStructure: {
    description: string | null;
    sections: ExamSpecificationSection[];
  };
  speedRequirements: SpeedRequirement[];
  scoring: ExamScoring;
  errorCounting: ExamErrorCounting;
  qualification: ExamQualificationRules;
  interfaceRules: Array<{
    feature: string;
    status: InterfaceRuleStatus;
    description: string | null;
  }>;
  skillTests: Array<{
    name: string;
    type: string | null;
    durationSeconds: number | null;
    maximumMarks: number | null;
    requirements?: Record<string, unknown>;
    description: string | null;
  }>;
  officialSources: Array<{
    title: string;
    url: string;
    type: string | null;
    publishedAt: string | null;
    description: string | null;
  }>;
  instructions: string[];
  specVersion: number;
  publishedAt?: string | null;
}

// Summary used on cards: GET /typing/exams/exam-specifications
export interface ExamSpecificationSummary {
  examId: string;
  quickFacts: ExamQuickFacts;
  typingRules: { passageWordCount: number | null };
  speedRequirements: SpeedRequirement[];
  scoring: Pick<
    ExamScoring,
    "enabled" | "maximumMarks" | "minimumPassingMarks"
  >;
  qualification: Pick<ExamQualificationRules, "mode" | "minimumMarks">;
  specVersion: number;
}

export interface ExamTiming {
  durationSeconds: number;
  compensatoryTimeSeconds: number;
  durationWithCompensatorySeconds: number;
}

// List item: one exam with its summary specification.
export interface ExamWithSpecification {
  exam: ExamSummary;
  specification: ExamSpecificationSummary;
}

// Detail response: one exam with its full specification.
export interface ExamSpecificationDetail {
  exam: ExamSummary;
  specification: ExamSpecification;
  timing: ExamTiming;
}

// Everything the exam page needs to show details and start the test.
export interface ExamStartData extends ExamSpecificationDetail {
  passages: TypingPassage[];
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
  // Older passages were stored without these counts.
  wordCount?: number;
  characterCount?: number;
  keystrokeCount?: number;
  difficulty?: "EASY" | "MEDIUM" | "HARD";
  estimatedDuration?: number; // seconds
}

// ======================================================
// RESULT TYPES
// ======================================================

export type ExamKind = "WORD" | "CHARACTER" | "HYBRID" | (string & {});
export type MetricKind = "word" | "character";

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
  elapsedSeconds?: number;
}

export interface CharacterCoreResult {
  expectedCharacters: number;
  typedCharacters: number;
  correctCharacters: number;
  incorrectCharacters: number;
  missingCharacters: number;
  extraCharacters: number;
  accuracy: number;
  grossCpm: number;
  correctCpm: number;
  elapsedSeconds?: number;
}

export interface HybridCoreResult {
  word?: WordCoreResult | null;
  character?: CharacterCoreResult | null;
}

// ---------- keystrokes ----------

export interface KeystrokeMetrics {
  version: string;
  unit: "CODE_POINT" | "GRAPHEME" | (string & {});
  keyboardLayout: string;
  shiftCounted: boolean;
  keystrokesPerWord: number;
  expectedKeystrokes: number;
  typedKeystrokes: number;
  alignedKeystrokes: number;
  errorKeystrokes: number;
  reachedKeystrokes: number;
  keystrokeAccuracy: number;
  expectedStandardWords: number;
  typedStandardWords: number;
  // Key depressions per hour (typing-exam standard for KDPH exams).
  grossKdph: number;
  alignedKdph: number;
  grossStandardWpm: number;
  alignedStandardWpm: number;
  elapsedSeconds: number;
  rulesSource: "EXAM" | "DEFAULT" | (string & {});
}

// ---------- counting rules used for the comparison ----------

export interface CountingConfig {
  segmentationUnit: "CODE_POINT" | "GRAPHEME" | (string & {});
  caseSensitive: boolean;
  punctuationSensitive: boolean;
  whitespaceSensitive: boolean;
  unicodeNormalization: "NFC" | "NFD" | "NFKC" | "NFKD" | (string & {});
  keyboardLayout: string;
  locale: string;
}

// ---------- mistakes ----------

export type MistakeType =
  | "SPELLING"
  | "DIACRITIC"
  | "OMISSION"
  | "ADDITION"
  | "REPETITION"
  | "INCOMPLETE_WORD"
  | "NUMBER"
  | "SYMBOL"
  | "SPACING"
  | "CAPITALISATION"
  | "PUNCTUATION"
  | "TRANSPOSITION"
  | (string & {});

export type MistakeSeverity = "FULL" | "HALF" | "IGNORED" | (string & {});

export type MistakeOperation =
  | "SUBSTITUTION"
  | "OMISSION"
  | "ADDITION"
  | (string & {});

export interface MistakeTypeSummary {
  count: number;
  severity: MistakeSeverity;
  weight: number;
}

export interface MistakeRecord {
  type: MistakeType;
  categories: MistakeType[];
  severity: MistakeSeverity;
  weight: number;
  operation: MistakeOperation;
  // 1-based word number in the passage. null for added words.
  index: number | null;
  // 1-based word number in the typed text. null for omitted words.
  typedIndex: number | null;
  expected: string;
  typed: string;
}

export interface MistakeRules {
  enabled: boolean;
  halfMistakeEnabled: boolean;
  halfMistakeWeight: number;
  penaltyWordsPerMistake: number;
  freeErrorPercentage: number;
  speedBasis: "ACTUAL_WORDS" | (string & {});
  errorBase: "TYPED_WORDS" | "EXPECTED_WORDS" | (string & {});
  maxRecords: number;
  severity: Partial<Record<MistakeType, MistakeSeverity>>;
  presets: string[];
  warnings: string[];
}

export interface MistakeMetrics {
  version: string;
  fullMistakes: number;
  halfMistakes: number;
  ignoredMistakes: number;
  totalMistakes: number;
  penalisedMistakes: number;
  errorPercentage: number;
  accuracy: number;
  grossWpm: number;
  netWpm: number;
  expectedWords: number;
  typedWords: number;
  reachedWords: number;
  errorBaseWords: number;
  byType: Partial<Record<MistakeType, MistakeTypeSummary>>;
  records: MistakeRecord[];
  recordCount: number;
  recordsTruncated: boolean;
  rules: MistakeRules;
}

// Keystroke / counting / mistake blocks stored beside the word and character results.
export interface CoreExtras {
  keystrokes?: KeystrokeMetrics | null;
  counting?: CountingConfig | null;
  mistakes?: MistakeMetrics | null;
}

export interface CoreResult extends CoreExtras {
  word: WordCoreResult | null;
  character: CharacterCoreResult | null;
  hybrid: HybridCoreResult | null;
}

// Metrics returned inside every result API (submit, summary, analytics).
// WORD exam      -> word + character
// CHARACTER exam -> character only
// HYBRID exam    -> word + character + hybrid
// All exams      -> keystrokes + counting + mistakes (when calculated)
export interface ResultCoreMetrics extends CoreExtras {
  word?: WordCoreResult | null;
  character?: CharacterCoreResult | null;
  hybrid?: HybridCoreResult | null;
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
  unit: "WPM" | "CPM" | (string & {});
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

export interface QualificationCriteria {
  speed: ExamSpeed | null;
  errors: ExamErrorAssessment | null;
  marks: ExamMarks | null;
}

export interface ExamQualification {
  type?: string;
  passed: boolean | null;
  status: "QUALIFIED" | "NOT_QUALIFIED" | "NOT_CALCULATED" | (string & {});
  reasons: string[];
  // Summary API returns `criteria`; the submit API returns the three flags.
  criteria?: QualificationCriteria;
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
  assessmentType: string;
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
  examType?: ExamKind;
  policyStatus?: string;
}

export interface TypingResult {
  attemptId: string;
  userId: string | null;
  examId: string;
  passageId: string;
  examType: ExamKind;
  categoryGroup: "OPEN" | "RESERVED" | null;
  language: string;
  elapsedSeconds: number;
  coreResult: CoreResult;
  examResult?: ExamResult;
  officialResult?: ExamResult;
  isDemo?: boolean;
}

export interface PerformanceTimelineEntry {
  elapsedMs: number;
  typedText: string;
}

export interface TypingInputEvent {
  sequence: number; // starts at 1
  elapsedMs: number;
  inputType:
    | "insertText"
    | "deleteContentBackward"
    | "deleteContentForward"
    | (string & {});
  start: number;
  end: number;
  insertedText: string;
  deletedText: string;
  selectionStartAfter: number;
  selectionEndAfter: number;
  inputSource?: "keyboard" | (string & {});
}

// POST /typing/attempts/:attemptId/submit
export interface SubmitAttemptPayload {
  submissionId: string;
  typedText: string;
  performanceTimeline: PerformanceTimelineEntry[];
  inputEvents?: TypingInputEvent[];
}

export interface InputEventsStatus {
  status: "VERIFIED" | "NOT_PROVIDED" | "REJECTED" | (string & {});
  count: number;
  reason: string | null;
  // Present only when status is REJECTED.
  diagnostics?: Record<string, unknown>;
}

// POST /attempts/:attemptId/submit
export interface SubmitResult {
  id: string;
  attemptId: string;
  status: string;
  submittedAt: string;
  elapsedSeconds: number;
  examType: ExamKind;
  language: string;
  assessmentType:
    | "MARKS_AND_SPEED"
    | "MARKS_ONLY"
    | "SPEED_ONLY"
    | "QUALIFYING_ONLY"
    | "CUSTOM"
    | (string & {});
  marks: ExamMarks | null;
  speed: ExamSpeed | null;
  qualification: ExamQualification;
  verification: ExamVerification;
  coreMetrics: ResultCoreMetrics;
  details: {
    wordResultId: string | null;
    characterResultId: string | null;
    analyticsId: string | null;
  } | null;
  // Not returned when an already submitted attempt is replayed.
  analyticsAvailable?: boolean;
  inputEvents: InputEventsStatus | null;
}

export interface SubmitAttemptResponse {
  result: SubmitResult;
  idempotent: boolean;
}

// ======================================================
// RESULT SUMMARY  (GET /:attemptId/result)
// ======================================================

export interface CountSet {
  expected: number;
  typed: number;
  correct: number;
  incorrect: number;
  missing: number;
  extra: number;
}

export interface ResultErrorCounts {
  words: number;
  characters: number;
  // WORD exam = words, CHARACTER exam = characters, HYBRID = both.
  total: number;
}

export interface ResultSummaryMetrics {
  words: CountSet | null;
  characters: CountSet | null;
  errors: {
    incorrect: ResultErrorCounts;
    missing: ResultErrorCounts;
    extra: ResultErrorCounts;
  };
}

export interface TypingResultSummary {
  attemptId: string;
  resultId: string;
  exam: { id: string; name: string; code: string; type: ExamKind };
  passage: { id: string; title: string; language: string };
  submittedAt: string;
  elapsedSeconds: number;
  qualification: ExamQualification;
  coreMetrics: ResultCoreMetrics;
  summary: ResultSummaryMetrics;
  verification: ExamVerification;
  marks?: ExamMarks | null;
  attempt: {
    id: string;
    status: string;
    startedAt: string;
    submittedAt: string | null;
  };
  examType: ExamKind;
  language: string;
  examPolicy: {
    assessmentType: string | null;
    speed: ExamSpeed | null;
    errors: ExamErrorAssessment | null;
    marks: ExamMarks | null;
    test: {
      durationSeconds?: number;
      passageWords?: number;
      categoryGroup?: "OPEN" | "RESERVED" | null;
    } | null;
  };
}

// ======================================================
// ANALYTICS  (GET /:attemptId/analytics, /stored-analytics)
// ======================================================

export interface AnalyticsTimelinePoint {
  minute: number;
  interval: number;
  startSeconds: number;
  endSeconds: number;
  intervalSeconds: number;

  // word metrics of this interval
  typedWords?: number | null;
  correctWords?: number | null;
  incorrectWords?: number | null;
  missingWords?: number | null;
  extraWords?: number | null;
  grossWpm?: number | null;
  correctWpm?: number | null;
  wordAccuracy?: number | null;
  cumulativeTypedWords?: number | null;
  cumulativeCorrectWords?: number | null;

  // character metrics of this interval
  typedCharacters?: number | null;
  correctCharacters?: number | null;
  incorrectCharacters?: number | null;
  missingCharacters?: number | null;
  extraCharacters?: number | null;
  grossCpm?: number | null;
  correctCpm?: number | null;
  characterAccuracy?: number | null;
  cumulativeTypedCharacters?: number | null;
  cumulativeCorrectCharacters?: number | null;

  // main accuracy (word accuracy for WORD, character accuracy for CHARACTER)
  accuracy?: number | null;
}

export interface TypingActivity {
  totalInputEvents: number | null;
  insertionCount: number | null;
  deletionCount: number | null;
  replacementCount: number | null;
  backspaceCount: number | null;
  deleteKeyCount: number | null;
  pauseCount: number;
  totalPauseSeconds: number;
  longestPauseSeconds: number | null;
  averagePauseSeconds: number;
  activeTypingSeconds: number | null;
  idleSeconds: number;
  correctionRate: number | null;
}

export interface AnalyticsInsights {
  speedImproved: boolean | null;
  accuracyImproved: boolean | null;
  speedDropDetected: boolean | null;
  accuracyDropDetected: boolean | null;
  strongestInterval: number | null;
  weakestInterval: number | null;
  mostConsistentMetric: "WORD" | "CHARACTER" | "NONE" | (string & {});
}

export type ChartDataPoint = Record<string, string | number | null | undefined>;

export interface AnalyticsMetric {
  available: boolean;
  unit?: string;
  data?: ChartDataPoint[];
  total?: number;
}

export interface UnitBreakdown {
  correct: number;
  incorrect: number;
  missing: number;
  extra: number;
}

// Word and character breakdowns are added when both metrics exist (WORD / HYBRID exams).
export interface AccuracyBreakdownMetric extends AnalyticsMetric {
  word?: UnitBreakdown;
  character?: UnitBreakdown;
}

export interface SpeedSummaryMetric {
  available: boolean;
  unit: string;
  average: number | null;
  highest: number | null;
  lowest: number | null;
  character?: {
    unit: string;
    average: number | null;
    highest: number | null;
    lowest: number | null;
  };
}

export interface AnalyticsBody {
  available: boolean;
  intervalSeconds: number;
  metricType: "WPM" | "CPM" | "WPM_AND_CPM" | (string & {});
  speedTimeline: AnalyticsTimelinePoint[];
  metricAvailability?: { word: boolean; character: boolean } | null;
  activity?: TypingActivity | null;
  insights?: AnalyticsInsights | null;

  highestWpm?: number | null;
  lowestWpm?: number | null;
  averageWpm?: number | null;
  averageWordAccuracy?: number | null;
  wordConsistencyPercentage?: number | null;

  highestCpm?: number | null;
  lowestCpm?: number | null;
  averageCpm?: number | null;
  averageCharacterAccuracy?: number | null;
  characterConsistencyPercentage?: number | null;

  averageAccuracy?: number | null;
}

export interface TypingResultAnalytics {
  attemptId: string;
  resultId: string;
  examId: string;
  examType: ExamKind;
  elapsedSeconds: number;
  coreMetrics: ResultCoreMetrics;
  summary: ResultSummaryMetrics;
  analytics: AnalyticsBody;
  charts: {
    speedTrend: AnalyticsMetric;
    accuracyTrend: AnalyticsMetric;
    typingVolume: AnalyticsMetric;
    correctVsIncorrect: AnalyticsMetric;
    errorBreakdown: AnalyticsMetric;
    accuracyBreakdown: AccuracyBreakdownMetric;
    speedDistribution: AnalyticsMetric;
    intervalPerformance: AnalyticsMetric;
    speedSummary: SpeedSummaryMetric;
  };
  // The page calculates its own fastest / slowest interval from the timeline.
  insights: {
    fastestInterval?: number | null;
    slowestInterval?: number | null;
    accuracyTrend: "IMPROVING" | "DECLINING" | "STEADY" | null;
  };
}

export interface StoredTypingAnalytics {
  attemptId: string;
  resultId: string;
  analytics: AnalyticsBody;
}

// ======================================================
// RESULT DETAILS  (GET /:attemptId/detail-result)
// ======================================================

export type DetailErrorType = "incorrect" | "missing" | "extra";
export type DetailUnit = "WORD" | "CHARACTER";

export interface TextPosition {
  start: number; // 0-based start offset in the text
  end: number; // exclusive end offset
}

export interface TypingResultDetailRecord {
  unit: DetailUnit;
  type: DetailErrorType;
  index: number; // words: 1-based word number, characters: 1-based character number
  expected: string | null;
  typed: string | null;
  // CHARACTER records usually have no positions.
  expectedPosition: TextPosition | null;
  typedPosition: TextPosition | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  previousPage: number | null;
}

export interface TypingResultDetails {
  attemptId: string;
  type: DetailErrorType;
  pagination: PaginationMeta;
  // WORD records and CHARACTER records are returned together.
  records: TypingResultDetailRecord[];
}

export interface CompleteResultViewResponse {
  attemptId: string;
  completed?: boolean;
  isDemo?: boolean;
  [key: string]: unknown;
}

// ======================================================
// START ATTEMPT
// ======================================================

export interface StartAttemptPayload {
  examId: string;
  passageId: string;
  keyboardLayout?: string;
  categoryGroup?: "OPEN" | "RESERVED";
  calculationInputs?: Record<string, unknown>;
}

export interface StartAttemptResponse {
  attemptId?: string;
  examId?: string;
  passageId?: string;
  startedAt?: string;
  durationSeconds?: number;
  isDemo?: boolean;
  keyboardLayout?: string;
  keyboardLayouts?: string[];
  passage?: { title: string; language: string; text: string };
  categoryGroup?: "OPEN" | "RESERVED" | null;
  [key: string]: unknown;
}

// ======================================================
// ADD THESE to  types/typingExam.types.ts  (PASSAGE section)
// TypingPassage already has source?: "SYSTEM" | "USER" | string, so it is unchanged.
// ======================================================

export type PassageDifficulty = "EASY" | "MEDIUM" | "HARD";

// POST /typing/custom-passages
export interface CreateCustomPassagePayload {
  examId: string;
  title: string;
  text: string;
  difficulty: PassageDifficulty;
}

// GET /typing/custom-passages?examId=&difficulty=&page=&limit=
export interface CustomPassageListParams {
  examId?: string; // omit to get all of the user's custom passages
  difficulty?: PassageDifficulty;
  page?: number;
  limit?: number; // max 50
}

export interface PassagePagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface CustomPassageListResult {
  items: TypingPassage[];
  pagination: PassagePagination | null;
}
