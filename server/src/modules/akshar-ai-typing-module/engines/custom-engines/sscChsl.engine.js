import { TYPING_EXAM_IDS } from "../../config/examIds.js";

// --------------------------------------------------
// SSC CHSL LDC / JSA EXAM POLICIES
// --------------------------------------------------

const SSC_CHSL_ENGINES = Object.freeze({
  [TYPING_EXAM_IDS.SSC_CHSL_LDC_JSA_ENGLISH]: {
    authority: "SSC",
    exam: "Combined Higher Secondary (10+2) Level Examination",
    post: "LDC / JSA",

    language: "english",
    examType: "WORD",

    tier: "TIER_II",
    section: "TYPING_TEST",

    durationSeconds: 600,

    typing: {
      requiredWpm: 35,
      requiredKdpH: 10500,

      errorLimitPercentage: 7,

      officialErrorLimits: Object.freeze({
        UR: 7,
        OTHER: 10,
      }),

      errorDecimalPlaces: 2,

      qualifying: true,
      marksAddedToMerit: false,
    },

    officialSource: {
      url: "https://ssc.gov.in/",
    },
  },

  [TYPING_EXAM_IDS.SSC_CHSL_LDC_JSA_HINDI]: {
    authority: "SSC",
    exam: "Combined Higher Secondary (10+2) Level Examination",
    post: "LDC / JSA",

    language: "hindi",
    examType: "WORD",

    tier: "TIER_II",
    section: "TYPING_TEST",

    durationSeconds: 600,

    typing: {
      requiredWpm: 30,
      requiredKdpH: 9000,

      errorLimitPercentage: 7,

      officialErrorLimits: Object.freeze({
        UR: 7,
        OTHER: 10,
      }),

      errorDecimalPlaces: 2,

      qualifying: true,
      marksAddedToMerit: false,

      font: "MANGAL",
    },

    officialSource: {
      url: "https://ssc.gov.in/",
    },
  },
});

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function round(value, precision = 2) {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** precision;

  return Number(
    (Math.round((value + Number.EPSILON) * factor) / factor).toFixed(precision),
  );
}

function getSscChslEngine(examCode) {
  const exam = SSC_CHSL_ENGINES[examCode];

  if (!exam) {
    throw new Error(`SSC CHSL engine not found: ${examCode}`);
  }

  return exam;
}

function getWordResult(coreResult) {
  if (!coreResult || typeof coreResult !== "object") {
    throw new TypeError("coreResult is required");
  }

  const wordResult = coreResult.word ?? coreResult.hybrid?.word ?? coreResult;

  if (
    !wordResult ||
    typeof wordResult !== "object" ||
    Array.isArray(wordResult)
  ) {
    throw new TypeError("Valid WORD core result is required");
  }

  return wordResult;
}

// --------------------------------------------------
// ERROR CALCULATION
// --------------------------------------------------

function calculateSscErrorPercentage(wordResult, decimalPlaces = 2) {
  const errors = wordResult.errors ?? {};

  const incorrectErrors = Array.isArray(errors.incorrect)
    ? errors.incorrect.length
    : 0;

  const missingErrors = Array.isArray(errors.missing)
    ? errors.missing.length
    : 0;

  const extraErrors = Array.isArray(errors.extra) ? errors.extra.length : 0;

  const totalMistakes = incorrectErrors + missingErrors + extraErrors;

  const typedWords = Number(wordResult.typedWords);

  if (!Number.isInteger(typedWords) || typedWords < 0) {
    throw new Error("Invalid typedWords in core result");
  }

  if (typedWords === 0) {
    return 0;
  }

  return round((totalMistakes / typedWords) * 100, decimalPlaces);
}

// --------------------------------------------------
// SPEED ASSESSMENT
// --------------------------------------------------

function calculateSscSpeed(wordResult, exam) {
  const achievedWpm = Number(wordResult.correctWpm);

  if (!Number.isFinite(achievedWpm) || achievedWpm < 0) {
    throw new Error("Invalid correctWpm in core result");
  }

  const requiredWpm = exam.typing.requiredWpm;

  return {
    value: round(achievedWpm),
    unit: "WPM",
    required: requiredWpm,
    passed: achievedWpm >= requiredWpm,
  };
}

// --------------------------------------------------
// ERROR ASSESSMENT
// --------------------------------------------------

function calculateSscErrors(wordResult, exam) {
  const errorPercentage = calculateSscErrorPercentage(
    wordResult,
    exam.typing.errorDecimalPlaces,
  );

  const allowedErrorPercentage = exam.typing.errorLimitPercentage;

  return {
    percentage: errorPercentage,
    allowedPercentage: allowedErrorPercentage,
    passed: errorPercentage <= allowedErrorPercentage,
  };
}

// --------------------------------------------------
// QUALIFICATION
// --------------------------------------------------

function calculateSscQualification(speed, errors) {
  const passed = speed.passed && errors.passed;

  const reasons = [];

  if (!speed.passed) {
    reasons.push("MINIMUM_TYPING_SPEED_NOT_MET");
  }

  if (!errors.passed) {
    reasons.push("ERROR_LIMIT_EXCEEDED");
  }

  if (passed) {
    reasons.push("TYPING_TEST_QUALIFIED");
  }

  return {
    type: "SPEED_AND_ERROR_LIMIT",

    speedPassed: speed.passed,
    errorPassed: errors.passed,

    passed,
    status: passed ? "QUALIFIED" : "NOT_QUALIFIED",

    reasons,
  };
}

// --------------------------------------------------
// MAIN SSC CHSL RESULT ENGINE
// --------------------------------------------------

function calculateSscChslResult({ examCode, coreResult, user = null }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const exam = getSscChslEngine(examCode);
  const wordResult = getWordResult(coreResult);

  const speed = calculateSscSpeed(wordResult, exam);

  const errors = calculateSscErrors(wordResult, exam);

  const qualification = calculateSscQualification(speed, errors);

  const coreElapsed = Number(wordResult.elapsedSeconds);
  const effectiveElapsedSeconds =
    Number.isFinite(coreElapsed) && coreElapsed >= 0
      ? round(coreElapsed, 3)
      : exam.durationSeconds;

  return {
    // Exam identity.
    examCode,

    authority: exam.authority,
    exam: exam.exam,
    post: exam.post,

    language: exam.language,
    examType: exam.examType,

    tier: exam.tier,
    section: exam.section,

    // Assessment type.
    assessmentType: "QUALIFYING_ONLY",
    calculationAvailable: true,

    // No marks are awarded.
    marks: null,

    // Speed assessment.
    speed,

    // Error assessment.
    errors,

    // Final qualification.
    qualification,

    // Test configuration.
    test: {
      durationSeconds: exam.durationSeconds,
      elapsedSeconds: effectiveElapsedSeconds,
      qualifying: exam.typing.qualifying,
      marksAddedToMerit: exam.typing.marksAddedToMerit,
    },

    // Verification.
    verification: {
      officialCalculationAvailable: false,
      reason:
        "The configured default error threshold is used for application evaluation. Official category-specific evaluation has not been performed.",
    },

    // Calculation metadata.
    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,

      formulaType: "SPEED_AND_ERROR_LIMIT",

      expression:
        "correctWpm >= requiredWpm AND errorPercentage <= allowedErrorPercentage",

      calculatedAt: new Date(),
    },

    // Official reference.
    officialSource: exam.officialSource,
  };
}

// --------------------------------------------------
// ENGINE REGISTRY
// --------------------------------------------------

function hasSscChslEngine(examCode) {
  return Boolean(SSC_CHSL_ENGINES[examCode]);
}

export {
  SSC_CHSL_ENGINES,
  getSscChslEngine,
  calculateSscChslResult,
  hasSscChslEngine,
};
