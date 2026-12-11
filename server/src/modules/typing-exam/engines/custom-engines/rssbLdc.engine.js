import { TYPING_EXAM_IDS } from "../../config/examIds.js";
import {
  round as roundTo,
  getWordCoreResult,
  summarizeMistakes,
  summarizeKeystrokes,
} from "./shared.js";

// --------------------------------------------------
// RSSB LDC / JUNIOR ASSISTANT EXAM POLICIES
// --------------------------------------------------

// Marks come from the number of correct words. Mistakes are reported with the
// result; every wrong word counts in full.
const MISTAKE_RULES = Object.freeze({ preset: "ALL_FULL" });

const RSSB_LDC_ENGINES = Object.freeze({
  [TYPING_EXAM_IDS.RSSB_LDC_JUNIOR_ASSISTANT_HINDI]: {
    authority: "RSSB",
    exam: "Clerk Grade-II / Junior Assistant",
    post: "LDC / Junior Assistant",

    language: "hindi",
    examType: "WORD",

    phase: "PHASE_II",
    section: "HINDI_SPEED",

    durationSeconds: 600,

    marks: {
      maximum: 25,
      minimum: 9,
      marksPerCorrectWord: 0.0625,
    },

    mistakeRules: MISTAKE_RULES,

    officialSource: { url: "https://rssb.rajasthan.gov.in/" },
  },

  [TYPING_EXAM_IDS.RSSB_LDC_JUNIOR_ASSISTANT_ENGLISH]: {
    authority: "RSSB",
    exam: "Clerk Grade-II / Junior Assistant",
    post: "LDC / Junior Assistant",

    language: "english",
    examType: "WORD",

    phase: "PHASE_II",
    section: "ENGLISH_SPEED",

    durationSeconds: 600,

    marks: {
      maximum: 25,
      minimum: 9,
      marksPerCorrectWord: 0.05,
    },

    mistakeRules: MISTAKE_RULES,

    officialSource: { url: "https://rssb.rajasthan.gov.in/" },
  },
});

const round = (value) => roundTo(value, 4);

function getRssbLdcEngine(examCode) {
  const exam = RSSB_LDC_ENGINES[examCode];

  if (!exam) {
    throw new Error(`RSSB LDC engine not found: ${examCode}`);
  }

  return exam;
}

// --------------------------------------------------
// CORE RESULT
// --------------------------------------------------

function readCore(coreResult) {
  const word = getWordCoreResult(coreResult);

  const correctWords = Number(word.correctWords);

  if (!Number.isInteger(correctWords) || correctWords < 0) {
    throw new Error("Invalid correctWords in core result");
  }

  return {
    correctWords,
    mistakes: word.mistakes ?? null,
    keystrokes: word.keystrokes ?? null,
  };
}

// --------------------------------------------------
// MARKS
// --------------------------------------------------

function calculateRssbMarks(core, exam) {
  const { maximum, minimum, marksPerCorrectWord } = exam.marks;

  const obtained = round(
    Math.min(maximum, core.correctWords * marksPerCorrectWord),
  );

  return {
    obtained,
    maximum,
    percentage: round((obtained / maximum) * 100),
    minimumPassingMarks: minimum,
    passed: obtained >= minimum,
  };
}

// --------------------------------------------------
// QUALIFICATION
// --------------------------------------------------

function calculateRssbQualification(marks) {
  const passed = marks.passed;

  return {
    type: "MINIMUM_MARKS",

    minimumMarks: marks.minimumPassingMarks,

    marksPassed: passed,
    speedPassed: null,

    passed,
    status: passed ? "QUALIFIED" : "NOT_QUALIFIED",

    reasons: [
      passed ? "MINIMUM_MARKS_ACHIEVED" : "MINIMUM_PASSING_MARKS_NOT_MET",
    ],
  };
}

// --------------------------------------------------
// MAIN RSSB RESULT ENGINE
// --------------------------------------------------

function calculateRssbLdcResult({ examCode, coreResult }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const exam = getRssbLdcEngine(examCode);
  const core = readCore(coreResult);

  const marks = calculateRssbMarks(core, exam);
  const qualification = calculateRssbQualification(marks);

  return {
    examCode,

    authority: exam.authority,
    exam: exam.exam,
    post: exam.post,

    language: exam.language,
    examType: exam.examType,

    phase: exam.phase,
    section: exam.section,

    assessmentType: "MARKS_ONLY",
    calculationAvailable: true,

    marks,
    qualification,

    // Reported for the candidate. Not used by the marks formula.
    mistakes: summarizeMistakes(core.mistakes),
    keystrokes: summarizeKeystrokes(core.keystrokes),

    verification: {
      officialCalculationAvailable: false,
      reason:
        "The configured RSSB marks formula has not been independently verified against the applicable official notification.",
    },

    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,

      formulaType: "CORRECT_WORDS_MULTIPLIER",
      expression: "min(maximumMarks, correctWords * marksPerCorrectWord)",

      calculatedAt: new Date(),
    },

    officialSource: exam.officialSource,
  };
}

// --------------------------------------------------
// ENGINE REGISTRY
// --------------------------------------------------

function hasRssbLdcEngine(examCode) {
  return Boolean(RSSB_LDC_ENGINES[examCode]);
}

export {
  RSSB_LDC_ENGINES,
  getRssbLdcEngine,
  calculateRssbLdcResult,
  hasRssbLdcEngine,
};
