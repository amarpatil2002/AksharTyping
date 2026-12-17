// typingResult.types.ts
// Types for: /dashboard, /dashboard (full results), /results, /results/:id

/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */

export type ExamType = "WORD" | "CHARACTER" | "HYBRID";

export type AssessmentType =
  | "MARKS_ONLY"
  | "MARKS_AND_SPEED"
  | "SPEED_ONLY"
  | "QUALIFYING_ONLY"
  | "CUSTOM";

export type SpeedUnit = "WPM" | "CPM";
export type CategoryGroup = "OPEN" | "RESERVED";

export type MistakeSeverity = "FULL" | "HALF" | "IGNORE";

export type MistakeCategory =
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
  | "TRANSPOSITION";

export type MistakeOperation =
  | "SUBSTITUTION"
  | "OMISSION"
  | "ADDITION"
  | "GROUP";

export type InputEventsStatus = "VERIFIED" | "NOT_PROVIDED" | "REJECTED";

export interface Paginated<T> {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  previousPage: number | null;
  items: T[];
}

export interface PageParams {
  page?: number;
  limit?: number;
  [filter: string]: string | number | boolean | undefined;
}

/* -------------------------------------------------------------------------- */
/* Exam outcome pieces                                                        */
/* -------------------------------------------------------------------------- */

export interface SpeedResult {
  value: number | null;
  unit: SpeedUnit;
  required: number | null;
  passed: boolean | null;
}

export interface MarksResult {
  obtained: number | null;
  maximum: number | null;
  percentage: number | null;
  minimumPassingMarks: number | null;
  minimumPassingPercentage?: number | null;
  passed: boolean | null;
}

export interface QualificationResult {
  type: string;
  passed: boolean | null;
  status: "QUALIFIED" | "NOT_QUALIFIED" | "NOT_CALCULATED" | string;
  reasons: string[];
  speedPassed: boolean | null;
  marksPassed: boolean | null;
  errorPassed: boolean | null;
  correctWordsPassed?: boolean | null;
  minimumMarks?: number | null;
}

export interface ErrorAssessment {
  count: number;
  allowedCount?: number;
  percentage: number;
  allowedPercentage: number;
  passed: boolean;
  [extra: string]: unknown;
}

export interface VerificationInfo {
  officialCalculationAvailable: boolean;
  reason: string | null;
}

export interface FormulaInfo {
  applicationCalculationAvailable: boolean;
  officialCalculationAvailable: boolean;
  formulaType: string | null;
  expression: string | null;
  calculatedAt: string | null;
}

/* -------------------------------------------------------------------------- */
/* Core metrics                                                               */
/* -------------------------------------------------------------------------- */

export interface WordSummary {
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

export interface CharacterSummary {
  expectedCharacters: number;
  typedCharacters: number;
  correctCharacters: number;
  incorrectCharacters: number;
  missingCharacters: number;
  extraCharacters: number;
  accuracy: number;
  grossCpm: number;
  correctCpm: number;
  elapsedSeconds: number;
}

export interface KeystrokeMetrics {
  version: string;
  unit: "CODE_POINT" | "GRAPHEME";
  keyboardLayout: string | null;
  shiftCounted: boolean;
  keystrokesPerWord: number;
  expectedKeystrokes: number;
  typedKeystrokes: number;
  alignedKeystrokes: number | null;
  errorKeystrokes: number | null;
  reachedKeystrokes: number | null;
  keystrokeAccuracy: number | null;
  expectedStandardWords: number;
  typedStandardWords: number;
  grossKdph: number;
  alignedKdph: number | null;
  grossStandardWpm: number;
  alignedStandardWpm: number | null;
  elapsedSeconds: number;
  rulesSource?: string;
}

export interface MistakeRecord {
  type: MistakeCategory;
  categories: MistakeCategory[];
  severity: MistakeSeverity;
  weight: number;
  operation: MistakeOperation;
  index: number | null;
  typedIndex: number | null;
  expected: string;
  typed: string;
}

export interface MistakeTypeStat {
  count: number;
  severity: MistakeSeverity;
  weight: number;
}

export interface MistakeRules {
  enabled: boolean;
  halfMistakeEnabled: boolean;
  halfMistakeWeight: number;
  penaltyWordsPerMistake: number;
  freeErrorPercentage: number;
  speedBasis: "ACTUAL_WORDS" | "STANDARD_WORDS";
  errorBase: "TYPED_WORDS" | "PASSAGE_WORDS";
  maxRecords: number;
  severity: Record<MistakeCategory, MistakeSeverity>;
  presets: string[];
  warnings: string[];
}

export interface CoreMistakes {
  version: string;
  fullMistakes: number;
  halfMistakes: number;
  ignoredMistakes: number;
  totalMistakes: number;
  penalisedMistakes: number;
  errorPercentage: number | null;
  accuracy: number | null;
  grossWpm: number;
  netWpm: number;
  expectedWords: number;
  typedWords: number;
  reachedWords: number;
  errorBaseWords: number;
  byType: Partial<Record<MistakeCategory, MistakeTypeStat>>;
  records: MistakeRecord[];
  recordCount: number;
  recordsTruncated: boolean;
  rules: MistakeRules;
}

export interface CountingRules {
  segmentationUnit?: string;
  caseSensitive?: boolean;
  punctuationSensitive?: boolean;
  whitespaceSensitive?: boolean;
  unicodeNormalization?: string;
  keyboardLayout?: string;
  locale?: string;
  [extra: string]: unknown;
}

export interface CoreResult {
  word: WordSummary | null;
  character: CharacterSummary | null;
  keystrokes: KeystrokeMetrics | null;
  mistakes: CoreMistakes | null;
  counting: CountingRules | null;
}

/* -------------------------------------------------------------------------- */
/* Analytics                                                                  */
/* -------------------------------------------------------------------------- */

// Fields marked optional can be missing: they are not stored when null.
export interface WordInterval {
  typedWords?: number | null;
  correctWords?: number | null;
  incorrectWords?: number | null;
  missingWords?: number | null;
  extraWords?: number | null;
  grossWpm?: number | null;
  correctWpm?: number | null;
  accuracy?: number | null;
  cumulativeTypedWords?: number | null;
  cumulativeCorrectWords?: number | null;
}

export interface CharacterInterval {
  typedCharacters?: number | null;
  correctCharacters?: number | null;
  incorrectCharacters?: number | null;
  missingCharacters?: number | null;
  extraCharacters?: number | null;
  grossCpm?: number | null;
  correctCpm?: number | null;
  accuracy?: number | null;
  cumulativeTypedCharacters?: number | null;
  cumulativeCorrectCharacters?: number | null;
}

export interface TimelineItem {
  interval: number;
  minute: number | null;
  startSeconds: number;
  endSeconds: number;
  intervalSeconds: number;
  word?: WordInterval | null;
  character?: CharacterInterval | null;
}

export interface SpeedSummary {
  highest?: number | null;
  lowest?: number | null;
  average?: number | null;
  firstInterval?: number | null;
  lastInterval?: number | null;
  consistencyPercentage?: number | null;
  speedVariation?: number | null;
}

export interface AccuracySummary {
  average?: number | null;
  highest?: number | null;
  lowest?: number | null;
  firstInterval?: number | null;
  lastInterval?: number | null;
}

export interface VolumeSummary {
  total: number;
  correct: number;
  incorrect: number;
  missing: number;
  extra: number;
}

export interface MetricAnalytics {
  speed?: SpeedSummary;
  accuracy?: AccuracySummary;
  // Not stored in new results (the same counts are in the core summary).
  volume?: VolumeSummary;
}

export interface ActivityAnalytics {
  totalInputEvents: number | null;
  insertionCount: number | null;
  deletionCount: number | null;
  replacementCount: number | null;
  backspaceCount: number | null;
  deleteKeyCount: number | null;
  pauseCount: number | null;
  totalPauseSeconds: number | null;
  longestPauseSeconds: number | null;
  averagePauseSeconds: number | null;
  activeTypingSeconds: number | null;
  idleSeconds: number | null;
  correctionRate: number | null;
}

export interface AnalyticsInsights {
  speedImproved: boolean | null;
  accuracyImproved: boolean | null;
  speedDropDetected: boolean | null;
  accuracyDropDetected: boolean | null;
  strongestInterval: number | null;
  weakestInterval: number | null;
  mostConsistentMetric: "WORD" | "CHARACTER" | "NONE";
}

export interface ResultAnalytics {
  available: boolean;
  intervalSeconds: number;
  totalDurationSeconds: number;
  speedTimeline: TimelineItem[];
  activity: ActivityAnalytics | null;
  wordAnalytics: MetricAnalytics | null;
  characterAnalytics: MetricAnalytics | null;
  insights: AnalyticsInsights | null;
}

/* -------------------------------------------------------------------------- */
/* GET /results/:id                                                           */
/* -------------------------------------------------------------------------- */

export interface VerificationIssue {
  status: InputEventsStatus | string;
  reason: string | null;
}

export interface Scorecard {
  id: string;
  attemptId: string;
  createdAt: string;
  elapsedSeconds: number;
  isDemo: boolean;
  expiresAt: string | null;
  verified: boolean;
  verificationIssue: VerificationIssue | null;
  examType: ExamType;
  language: string;
  keyboardLayout: string | null;
  exam: string | null;
  examCode: string | null;
  authority: string | null;
  post: string | null;
  policyStatus: string | null;
  preset: string[];
  qualification: QualificationResult;
  speed: SpeedResult | null;
  marks: MarksResult | null;
  errors?: ErrorAssessment | null;
  verification: VerificationInfo;
  formula: FormulaInfo | null;
}

export interface ResultMetrics {
  netSpeed: {
    value: number | null;
    gross: number | null;
    required: number | null;
    unit: SpeedUnit;
  };
  marks: MarksResult | null;
  typedAccuracy: {
    value: number | null;
    passageAccuracy: number | null;
    errorPercentage: number | null;
  };
  mistakePenalty: {
    full: number;
    half: number;
    ignored: number;
    total: number;
    penalised: number;
    // Here byType is a plain count per category.
    byType: Partial<Record<MistakeCategory, number>>;
  };
  keystrokes: KeystrokeMetrics | null;
}

export interface WordSection {
  section: number;
  startIndex: number;
  endIndex: number;
  expectedWords: number;
  typedWords: number;
  correctWords: number;
  incorrectWords: number;
  missingWords: number;
  extraWords: number;
  accuracy: number;
}

export interface WordErrorItem {
  index: number;
  expected: string | null;
  typed: string | null;
  word: string | null;
  expectedOffset: number | null;
  typedOffset: number | null;
}

export interface MissingTail {
  fromIndex: number;
  count: number;
  tailPreview: string;
}

export interface FrequentWord {
  word: string;
  count: number;
}

export interface WordSectionDetail {
  summary: WordSummary;
  completionPercentage: number;
  remainingPercentage: number;
  quartiles: WordSection[];
  incorrect: WordErrorItem[];
  extra: WordErrorItem[];
  // A summary of the untyped tail, not a list of items.
  missing: MissingTail | null;
  frequentErrors: FrequentWord[];
  mistakeRecords: MistakeRecord[];
  mistakeRecordCount: number;
  charSummary: CharacterSummary | null;
}

export interface ResultDetail {
  scorecard: Scorecard;
  metrics: ResultMetrics;
  sections: Array<"word" | "character">;
  word?: WordSectionDetail;
  // Present for CHARACTER and HYBRID exams; same idea as the word block.
  character?: Record<string, unknown>;
  analytics: ResultAnalytics | null;
  text: unknown | null;
}

/* -------------------------------------------------------------------------- */
/* GET /results  (list)                                                       */
/* -------------------------------------------------------------------------- */

export interface ResultListItem {
  id: string;
  createdAt: string;
  elapsedSeconds: number;
  examType: ExamType;
  language: string;
  exam: string | null;
  examCode: string | null;
  authority: string | null;
  post: string | null;
  netSpeed: number | null;
  speed: SpeedResult | null;
  marks: MarksResult | null;
  qualification: QualificationResult;
  accuracy: number | null;
  wordSummary: WordSummary | null;
  characterSummary: CharacterSummary | null;
}

export type ResultList = Paginated<ResultListItem>;

/* -------------------------------------------------------------------------- */
/* GET /dashboard  (full result rows)                                         */
/* -------------------------------------------------------------------------- */

export interface ResultRowCounts {
  expected: number;
  typed: number;
  correct: number;
  incorrect: number;
  missing: number;
  extra: number;
  accuracy: number;
}

export interface ResultRow {
  // Raw result fields
  _id: string;
  attemptId: string;
  userId: string | null;
  examId: string;
  passageId: string;
  examType: ExamType;
  categoryGroup: CategoryGroup | null;
  language: string;
  elapsedSeconds: number;
  coreResult: CoreResult;
  details: {
    wordResultId: string | null;
    characterResultId: string | null;
    analyticsId: string | null;
  };
  officialResult: Record<string, unknown> | null;
  officialCalculationAvailable: boolean;
  officialCalculationReason: string | null;
  finalScore: number | null;
  marksObtained: number | null;
  maxMarks: number | null;
  qualified: boolean | null;
  // Not stored on new results (kept in officialResult).
  qualificationReason?: string | null;
  formulaSnapshot?: Record<string, unknown> | null;
  calculation?: { calculatedAt: string } | null;
  isDemo: boolean;
  expiresAt: string | null;
  metadata: {
    inputEvents?: {
      status: InputEventsStatus;
      count: number;
      reason: string | null;
      diagnostics?: Record<string, unknown>;
    };
    specVersion?: number | null;
    [extra: string]: unknown;
  };
  createdAt: string;
  updatedAt: string;

  // Flattened fields added for the UI
  id: string;
  verified: boolean;
  verificationStatus: InputEventsStatus | string;
  verificationReason: string | null;
  keyboardLayout: string | null;
  exam: string | null;
  examCode: string | null;
  post: string | null;
  authority: string | null;
  assessmentType: AssessmentType | null;
  speed: SpeedResult | null;
  marks: MarksResult | null;
  qualification: QualificationResult;
  policyStatus: string | null;
  accuracy: number | null;
  errorPercentage: number | null;
  fullMistakes: number | null;
  halfMistakes: number | null;
  ignoredMistakes: number | null;
  totalMistakes: number | null;
  penalisedMistakes: number | null;
  word: (ResultRowCounts & { grossWpm: number; correctWpm: number }) | null;
  character:
    | (ResultRowCounts & { grossCpm: number; correctCpm: number })
    | null;
  keystrokes: {
    version: string;
    unit: string;
    keyboardLayout: string | null;
    keystrokesPerWord: number;
    expected: number;
    typed: number;
    aligned: number | null;
    errors: number | null;
    accuracy: number | null;
    grossKdph: number;
    alignedKdph: number | null;
    grossStandardWpm: number;
    alignedStandardWpm: number | null;
  } | null;
  mistakeDetails: {
    byType: Partial<Record<MistakeCategory, MistakeTypeStat>>;
    records: MistakeRecord[];
    recordCount: number;
    recordsTruncated: boolean;
  } | null;
}

export type ResultRowList = Paginated<ResultRow>;

/* -------------------------------------------------------------------------- */
/* GET /dashboard                                                             */
/* -------------------------------------------------------------------------- */

export interface DashboardKpis {
  totalAttempts: number;
  averageNetSpeed: {
    value: number | null;
    unit: SpeedUnit;
    latest: number | null;
    target: number | null;
  };
  typedWordAccuracy: {
    value: number | null;
    latest: number | null;
    attempts: number;
  };
  qualificationRate: {
    percentage: number;
    qualified: number;
    notQualified: number;
    total: number;
  };
  keystrokeSpeed: {
    value: number | null;
    unit: "KDPH";
    latestGross: number | null;
    keysPerWord: number;
  };
  unverifiedCount: number;
}

export interface ActiveAttempt {
  attemptId: string;
  examId: string;
  categoryGroup: CategoryGroup | null;
  passageId: string;
  keyboardLayout: string | null;
  startedAt: string;
  status: "STARTED";
  typedChars: number;
  passagePreview: string;
}

interface ChartPointBase {
  resultId: string;
  date: string;
}

export interface SpeedProgressionPoint extends ChartPointBase {
  examType: ExamType;
  exam: string | null;
  layout: string | null;
  language: string;
  netWpm: number | null;
  grossWpm: number | null;
  required: number | null;
  verificationStatus: InputEventsStatus | string;
}

export interface AccuracyComparisonPoint extends ChartPointBase {
  wordAccuracy: number | null;
  characterAccuracy: number | null;
  mistakeAccuracy: number | null;
  keystrokeAccuracy: number | null;
}

export interface ExamComparisonRow {
  examCode: string;
  exam: string | null;
  layout: string | null;
  language: string;
  attempts: number;
  qualified: number;
  avgNetWpm: number | null;
  bestNetWpm: number | null;
  requiredWpm: number | null;
}

export interface ActivityPoint
  extends
    ChartPointBase,
    Partial<
      Pick<
        ActivityAnalytics,
        | "totalInputEvents"
        | "insertionCount"
        | "deletionCount"
        | "replacementCount"
        | "activeTypingSeconds"
        | "idleSeconds"
        | "totalPauseSeconds"
        | "pauseCount"
        | "backspaceCount"
        | "correctionRate"
      >
    > {
  available: boolean;
}

export interface DashboardCharts {
  speedProgression: SpeedProgressionPoint[];
  qualificationBreakdown: {
    qualified: number;
    failedSpeedOnly: number;
    failedSpeedAndMarks: number;
    failedMarksOnly: number;
    other: number;
  };
  mistakeTypes: Partial<Record<MistakeCategory, number>>;
  accuracyComparison: AccuracyComparisonPoint[];
  examComparison: ExamComparisonRow[];
  activity: ActivityPoint[];
}

export interface Dashboard {
  kpis: DashboardKpis;
  activeAttempt: ActiveAttempt | null;
  charts: DashboardCharts;
}
