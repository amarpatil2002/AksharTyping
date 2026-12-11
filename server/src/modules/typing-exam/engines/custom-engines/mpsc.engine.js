import { TYPING_EXAM_IDS } from "../../config/examIds.js";
import {
  round,
  getWordCoreResult,
  readWordCounts,
  readNumber,
  requireMistakes,
  summarizeMistakes,
  summarizeKeystrokes,
} from "./shared.js";

// --------------------------------------------------
// EXAM POLICIES
// Based on MPSC Group C 2022/2023 skill-test scheme.
// --------------------------------------------------

// This exam judges by mistakes, so the core engine must always produce them.
// Every wrong word counts in full. To score half mistakes, replace the preset
// with `{ halfMistakeEnabled: true }` once the notification confirms it.
const MISTAKE_RULES = Object.freeze({ preset: "ALL_FULL" });

const MPSC_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_ENGLISH]: {
    authority: "MPSC",
    exam: "MPSC Group C",
    post: "Clerk-Typist",

    language: "english",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",

    durationSeconds: 600,

    target: { unit: "WPM", minimum: 40 },

    counting: {
      wordMethod: "SPACE_SEPARATED",
      caseSensitive: true,
      punctuationSensitive: true,
    },

    mistakeRules: MISTAKE_RULES,
    requiresMistakes: true,

    errorLimits: { OPEN: 7, RESERVED: 10 },

    marks: { enabled: false },

    officialSource: { url: "https://mpsc.gov.in/" },
  },

  [TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_MARATHI]: {
    authority: "MPSC",
    exam: "MPSC Group C",
    post: "Clerk-Typist",

    language: "marathi",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",

    durationSeconds: 600,

    target: { unit: "WPM", minimum: 30 },

    counting: {
      wordMethod: "SPACE_SEPARATED",
      caseSensitive: false,
      punctuationSensitive: true,
    },

    mistakeRules: MISTAKE_RULES,
    requiresMistakes: true,

    errorLimits: { OPEN: 7, RESERVED: 10 },

    marks: { enabled: false },

    officialSource: { url: "https://mpsc.gov.in/" },
  },
});

function getMpscPolicy(examCode) {
  const policy = MPSC_EXAMS[examCode];

  if (!policy) {
    throw new Error(`MPSC policy not found: ${examCode}`);
  }

  return policy;
}

// --------------------------------------------------
// CANDIDATE CATEGORY
// --------------------------------------------------

function getMpscCategory(candidateData) {
  // Demo attempts pass candidateData as null.
  // Existing default behavior: use OPEN.
  if (candidateData == null) {
    return "OPEN";
  }

  if (typeof candidateData !== "object" || Array.isArray(candidateData)) {
    throw new TypeError("candidateData must be an object or null");
  }

  const categoryGroup = String(candidateData.categoryGroup || "")
    .trim()
    .toUpperCase();

  if (!["OPEN", "RESERVED"].includes(categoryGroup)) {
    throw new TypeError("candidateData.categoryGroup must be OPEN or RESERVED");
  }

  return categoryGroup;
}

// --------------------------------------------------
// CORE RESULT
// --------------------------------------------------

function readCore(coreResult) {
  const word = getWordCoreResult(coreResult);
  const counts = readWordCounts(word);

  // The passage length is the base for the allowed error count.
  if (counts.expectedWords <= 0) {
    throw new Error("Expected word count must be greater than zero.");
  }

  return {
    ...counts,
    grossWpm: readNumber(word, "grossWpm"),
    mistakes: requireMistakes(word),
    keystrokes: word.keystrokes ?? null,
  };
}

// --------------------------------------------------
// SPEED
// --------------------------------------------------

function calculateMpscSpeed(core, policy) {
  return {
    value: core.grossWpm,
    unit: "WPM",
    required: policy.target.minimum,
    passed: core.grossWpm >= policy.target.minimum,
  };
}

// --------------------------------------------------
// ERRORS
// --------------------------------------------------

function calculateMpscErrors(core, policy, categoryGroup) {
  const allowedPercentage = policy.errorLimits[categoryGroup];

  if (!Number.isFinite(allowedPercentage)) {
    throw new Error(
      `MPSC error limit not configured for category: ${categoryGroup}`,
    );
  }

  // Weighted mistakes the core engine found in the text the candidate typed.
  // Half mistakes are weighted by the exam's mistake rules.
  const totalErrors = core.mistakes.totalMistakes;

  // Allowed errors come from the actual passage length.
  const maximumErrors = Math.floor(
    (core.expectedWords * allowedPercentage) / 100,
  );

  const errorPercentage = round((totalErrors / core.expectedWords) * 100);

  // A passage left unfinished fails here, because untyped words are not
  // "mistakes" in the core engine.
  const minimumCorrectWords = core.expectedWords - maximumErrors;
  const correctWordsPassed = core.correctWords >= minimumCorrectWords;

  const errorLimitPassed = totalErrors <= maximumErrors;

  return {
    count: totalErrors,
    allowedCount: maximumErrors,

    fullMistakes: core.mistakes.fullMistakes,
    halfMistakes: core.mistakes.halfMistakes,

    percentage: errorPercentage,
    allowedPercentage,

    correctWords: core.correctWords,
    requiredCorrectWords: minimumCorrectWords,

    errorLimitPassed,
    correctWordsPassed,

    passed: errorLimitPassed && correctWordsPassed,
  };
}

// --------------------------------------------------
// QUALIFICATION
// --------------------------------------------------

function calculateMpscQualification(speed, errors) {
  const passed = speed.passed && errors.passed;

  const reasons = [];

  if (!speed.passed) reasons.push("MINIMUM_TYPING_SPEED_NOT_MET");
  if (!errors.errorLimitPassed) reasons.push("ERROR_LIMIT_EXCEEDED");
  if (!errors.correctWordsPassed) reasons.push("MINIMUM_CORRECT_WORDS_NOT_MET");
  if (passed) reasons.push("TYPING_TEST_QUALIFIED");

  return {
    type: "SPEED_AND_ERROR_LIMIT",

    speedPassed: speed.passed,
    errorPassed: errors.passed,
    correctWordsPassed: errors.correctWordsPassed,

    passed,
    status: passed ? "QUALIFIED" : "NOT_QUALIFIED",
    reasons,
  };
}

// --------------------------------------------------
// MAIN MPSC RESULT ENGINE
// --------------------------------------------------

function calculateMpscResult({ examCode, coreResult, candidateData = null }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const policy = getMpscPolicy(examCode);
  const category = getMpscCategory(candidateData);
  const core = readCore(coreResult);

  const speed = calculateMpscSpeed(core, policy);
  const errors = calculateMpscErrors(core, policy, category);
  const qualification = calculateMpscQualification(speed, errors);

  return {
    examCode,

    authority: policy.authority,
    exam: policy.exam,
    post: policy.post,

    language: policy.language,
    examType: policy.examType,
    policyStatus: policy.status,

    assessmentType: "QUALIFYING_ONLY",
    calculationAvailable: true,

    // No typing-test marks.
    marks: null,

    speed,
    errors,
    qualification,

    mistakes: summarizeMistakes(core.mistakes),
    keystrokes: summarizeKeystrokes(core.keystrokes),

    test: {
      durationSeconds: policy.durationSeconds,
      passageWords: core.expectedWords,
      categoryGroup: category,
    },

    verification: {
      officialCalculationAvailable: false,
      reason:
        "Implements the documented 2022/2023 MPSC skill-test criteria. Applicability must be verified against the specific recruitment notification.",
    },

    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,

      formulaType: "SPEED_AND_ERROR_LIMIT",

      expression:
        "grossWpm >= minimumWpm AND weightedMistakes <= allowedErrors AND correctWords >= minimumCorrectWords",

      calculatedAt: new Date(),
    },

    officialSource: policy.officialSource,
  };
}

// --------------------------------------------------
// ENGINE REGISTRY
// --------------------------------------------------

function hasMpscExam(id) {
  return Boolean(MPSC_EXAMS[id]);
}

export { MPSC_EXAMS, getMpscPolicy, calculateMpscResult, hasMpscExam };
