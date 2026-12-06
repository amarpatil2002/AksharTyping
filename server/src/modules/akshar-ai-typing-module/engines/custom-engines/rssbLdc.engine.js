import { TYPING_EXAM_IDS } from "../../config/examIds.js";

// --------------------------------------------------
// RSSB LDC / JUNIOR ASSISTANT EXAM POLICIES
// --------------------------------------------------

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

    officialSource: {
      url: "https://rssb.rajasthan.gov.in/",
    },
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

    officialSource: {
      url: "https://rssb.rajasthan.gov.in/",
    },
  },
});

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function round(value, precision = 4) {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** precision;

  return Number(
    (Math.round((value + Number.EPSILON) * factor) / factor).toFixed(precision),
  );
}

function getWordCoreResult(coreResult) {
  if (!coreResult || typeof coreResult !== "object") {
    throw new TypeError("coreResult is required");
  }

  const word = coreResult.word ?? coreResult.hybrid?.word ?? coreResult;

  if (!word || typeof word !== "object" || Array.isArray(word)) {
    throw new TypeError("Valid WORD core result is required");
  }

  return word;
}

function getRssbLdcEngine(examCode) {
  const exam = RSSB_LDC_ENGINES[examCode];

  if (!exam) {
    throw new Error(`RSSB LDC engine not found: ${examCode}`);
  }

  return exam;
}

// --------------------------------------------------
// CORE RESULT VALIDATION
// --------------------------------------------------

function validateCoreResult(coreResult) {
  const word = getWordCoreResult(coreResult);

  const correctWords = Number(word.correctWords);

  if (!Number.isInteger(correctWords) || correctWords < 0) {
    throw new Error("Invalid correctWords in core result");
  }

  return {
    correctWords,
  };
}

// --------------------------------------------------
// MARKS CALCULATION
// --------------------------------------------------

function calculateRssbMarks(core, exam) {
  const maximum = exam.marks.maximum;
  const minimum = exam.marks.minimum;
  const marksPerCorrectWord = exam.marks.marksPerCorrectWord;

  const obtained = round(
    Math.min(maximum, core.correctWords * marksPerCorrectWord),
  );

  const percentage = round((obtained / maximum) * 100);

  const passed = obtained >= minimum;

  return {
    obtained,
    maximum,
    percentage,
    minimumPassingMarks: minimum,
    passed,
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

function calculateRssbLdcResult({ examCode, coreResult, user = null }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const exam = getRssbLdcEngine(examCode);

  const core = validateCoreResult(coreResult);

  // Calculate RSSB-specific marks.
  const marks = calculateRssbMarks(core, exam);

  // Calculate qualification.
  const qualification = calculateRssbQualification(marks);

  return {
    // Exam identity.
    examCode,

    authority: exam.authority,
    exam: exam.exam,
    post: exam.post,

    language: exam.language,
    examType: exam.examType,

    phase: exam.phase,
    section: exam.section,

    // Assessment type.
    assessmentType: "MARKS_ONLY",
    calculationAvailable: true,

    // Exam-specific marks.
    marks,

    // Qualification.
    qualification,

    // Verification.
    verification: {
      officialCalculationAvailable: false,
      reason:
        "The configured RSSB marks formula has not been independently verified against the applicable official notification.",
    },

    // Calculation metadata.
    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,

      formulaType: "CORRECT_WORDS_MULTIPLIER",
      expression: "min(maximumMarks, correctWords * marksPerCorrectWord)",

      calculatedAt: new Date(),
    },

    // Official reference.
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
