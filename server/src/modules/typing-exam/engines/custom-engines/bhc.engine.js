import { TYPING_EXAM_IDS } from "../../config/examIds.js";
import {
  round,
  getWordCoreResult,
  readWordCounts,
  readNumber,
  summarizeMistakes,
  summarizeKeystrokes,
} from "./shared.js";

// --------------------------------------------------
// EXAM POLICIES
// --------------------------------------------------

// Marks are proportional to word accuracy. Mistakes are reported with the
// result, but the marks formula does not use half mistakes. Every wrong word
// counts in full until the official notification is verified.
const MISTAKE_RULES = Object.freeze({ preset: "ALL_FULL" });

const BHC_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.BHC_JUNIOR_CLERK_ENGLISH]: {
    authority: "BOMBAY_HIGH_COURT",
    exam: "Bombay High Court Clerk",
    post: "Clerk",
    language: "english",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",
    durationSeconds: 600,
    minimumWpm: 40,
    minimumPassingMarks: 10,
    maximumMarks: 20,
    mistakeRules: MISTAKE_RULES,
  },

  [TYPING_EXAM_IDS.BHC_JUNIOR_CLERK_MARATHI]: {
    authority: "BOMBAY_HIGH_COURT",
    exam: "Bombay High Court Clerk",
    post: "Clerk",
    language: "marathi",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",
    durationSeconds: 600,
    minimumWpm: 30,
    minimumPassingMarks: 10,
    maximumMarks: 20,
    mistakeRules: MISTAKE_RULES,
  },
});

function getBhcPolicy(examCode) {
  const policy = BHC_EXAMS[examCode];

  if (!policy) {
    throw new Error(`BHC policy not found: ${examCode}`);
  }

  return policy;
}

// --------------------------------------------------
// CORE RESULT
// --------------------------------------------------

function readCore(coreResult) {
  const word = getWordCoreResult(coreResult);

  readWordCounts(word);

  return {
    accuracy: round(readNumber(word, "accuracy", { max: 100 })),
    correctWpm: round(readNumber(word, "correctWpm")),
    mistakes: word.mistakes ?? null,
    keystrokes: word.keystrokes ?? null,
  };
}

// --------------------------------------------------
// MARKS
// --------------------------------------------------

function calculateBhcMarks(core, policy) {
  const maximum = policy.maximumMarks;

  const obtained = round((core.accuracy / 100) * maximum);

  return {
    obtained,
    maximum,
    percentage: core.accuracy,
    minimumPassingMarks: policy.minimumPassingMarks,
    passed: obtained >= policy.minimumPassingMarks,
  };
}

// --------------------------------------------------
// SPEED
// --------------------------------------------------

function calculateBhcSpeed(core, policy) {
  return {
    value: core.correctWpm,
    unit: "WPM",
    required: policy.minimumWpm,
    passed: core.correctWpm >= policy.minimumWpm,
  };
}

// --------------------------------------------------
// QUALIFICATION
// --------------------------------------------------

function calculateQualification(speed, marks) {
  const passed = speed.passed && marks.passed;

  const reasons = [];

  if (!speed.passed) reasons.push("MINIMUM_SPEED_NOT_MET");
  if (!marks.passed) reasons.push("MINIMUM_PASSING_MARKS_NOT_MET");
  if (passed) reasons.push("APPLICATION_QUALIFICATION_PASSED");

  return {
    passed,
    status: passed ? "QUALIFIED" : "NOT_QUALIFIED",
    reasons,
  };
}

// --------------------------------------------------
// MAIN BHC RESULT ENGINE
// --------------------------------------------------

function calculateBhcResult({ examCode, coreResult }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const policy = getBhcPolicy(examCode);
  const core = readCore(coreResult);

  const marks = calculateBhcMarks(core, policy);
  const speed = calculateBhcSpeed(core, policy);
  const qualification = calculateQualification(speed, marks);

  return {
    examCode,

    authority: policy.authority,
    exam: policy.exam,
    post: policy.post,
    language: policy.language,
    examType: policy.examType,
    policyStatus: policy.status,

    assessmentType: "MARKS_AND_SPEED",
    calculationAvailable: true,

    marks,
    speed,
    qualification,

    // Reported for the candidate. Not used by the marks formula.
    mistakes: summarizeMistakes(core.mistakes),
    keystrokes: summarizeKeystrokes(core.keystrokes),

    verification: {
      officialCalculationAvailable: false,
      reason:
        "The official BHC marks calculation formula has not been independently verified.",
    },

    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,
      scoringBasis: "APPLICATION_ACCURACY_PROPORTIONAL",
      formulaType: "ACCURACY_PROPORTIONAL",
      expression: "(accuracy / 100) * maximumMarks",
      calculatedAt: new Date(),
    },
  };
}

// --------------------------------------------------
// ENGINE REGISTRY
// --------------------------------------------------

const hasBhcExam = (id) => Boolean(BHC_EXAMS[id]);

export { BHC_EXAMS, getBhcPolicy, calculateBhcResult, hasBhcExam };
