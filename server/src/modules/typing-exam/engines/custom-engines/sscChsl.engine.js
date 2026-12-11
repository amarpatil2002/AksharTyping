import { TYPING_EXAM_IDS } from "../../config/examIds.js";
import {
  round,
  getWordCoreResult,
  readNumber,
  requireMistakes,
  summarizeMistakes,
  summarizeKeystrokes,
} from "./shared.js";

// --------------------------------------------------
// SSC CHSL LDC / JSA EXAM POLICIES
// --------------------------------------------------

// This exam judges by an error percentage, so the core engine must always
// produce mistakes. Every wrong word counts in full. To score half mistakes,
// replace the preset with `{ halfMistakeEnabled: true }` after verifying the
// official rule.
const MISTAKE_RULES = Object.freeze({
  preset: "ALL_FULL",
  errorBase: "TYPED_WORDS",
});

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

    mistakeRules: MISTAKE_RULES,
    requiresMistakes: true,

    typing: {
      requiredWpm: 35,
      requiredKdpH: 10500,

      errorLimitPercentage: 7,

      officialErrorLimits: Object.freeze({ UR: 7, OTHER: 10 }),

      errorDecimalPlaces: 2,

      qualifying: true,
      marksAddedToMerit: false,
    },

    officialSource: { url: "https://ssc.gov.in/" },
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

    mistakeRules: MISTAKE_RULES,
    requiresMistakes: true,

    typing: {
      requiredWpm: 30,
      requiredKdpH: 9000,

      errorLimitPercentage: 7,

      officialErrorLimits: Object.freeze({ UR: 7, OTHER: 10 }),

      errorDecimalPlaces: 2,

      qualifying: true,
      marksAddedToMerit: false,

      font: "MANGAL",
    },

    officialSource: { url: "https://ssc.gov.in/" },
  },
});

function getSscChslEngine(examCode) {
  const exam = SSC_CHSL_ENGINES[examCode];

  if (!exam) {
    throw new Error(`SSC CHSL engine not found: ${examCode}`);
  }

  return exam;
}

// --------------------------------------------------
// CORE RESULT
// --------------------------------------------------

function readCore(coreResult) {
  const word = getWordCoreResult(coreResult);

  return {
    correctWpm: readNumber(word, "correctWpm"),
    elapsedSeconds: Number(word.elapsedSeconds),
    mistakes: requireMistakes(word),
    keystrokes: word.keystrokes ?? null,
  };
}

// --------------------------------------------------
// SPEED ASSESSMENT
// --------------------------------------------------

function calculateSscSpeed(core, exam) {
  const requiredWpm = exam.typing.requiredWpm;
  const keystrokes = core.keystrokes;

  return {
    value: round(core.correctWpm),
    unit: "WPM",
    required: requiredWpm,
    passed: core.correctWpm >= requiredWpm,

    // Key depressions per hour (informational). The pass decision still uses
    // correct WPM until the official KDPH counting method is confirmed.
    keystrokes: keystrokes
      ? {
          countedAs: keystrokes.unit,
          grossKdph: keystrokes.grossKdph,
          alignedKdph: keystrokes.alignedKdph,
          requiredKdph: exam.typing.requiredKdpH,
          grossMeetsRequired: keystrokes.grossKdph >= exam.typing.requiredKdpH,
          alignedMeetsRequired:
            keystrokes.alignedKdph === null
              ? null
              : keystrokes.alignedKdph >= exam.typing.requiredKdpH,
          decidesResult: false,
        }
      : null,
  };
}

// --------------------------------------------------
// ERROR ASSESSMENT
// --------------------------------------------------

function calculateSscErrors(core, exam) {
  const { mistakes } = core;
  const typedWords = mistakes.typedWords;

  if (!Number.isInteger(typedWords) || typedWords < 0) {
    throw new Error("Invalid mistakes.typedWords in core result");
  }

  // Weighted mistakes over the words the candidate typed.
  const percentage =
    typedWords === 0
      ? 0
      : round(
          (mistakes.totalMistakes / typedWords) * 100,
          exam.typing.errorDecimalPlaces,
        );

  const allowedPercentage = exam.typing.errorLimitPercentage;

  return {
    count: mistakes.totalMistakes,
    fullMistakes: mistakes.fullMistakes,
    halfMistakes: mistakes.halfMistakes,

    typedWords,
    percentage,
    allowedPercentage,
    passed: percentage <= allowedPercentage,
  };
}

// --------------------------------------------------
// QUALIFICATION
// --------------------------------------------------

function calculateSscQualification(speed, errors) {
  const passed = speed.passed && errors.passed;

  const reasons = [];

  if (!speed.passed) reasons.push("MINIMUM_TYPING_SPEED_NOT_MET");
  if (!errors.passed) reasons.push("ERROR_LIMIT_EXCEEDED");
  if (passed) reasons.push("TYPING_TEST_QUALIFIED");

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

function calculateSscChslResult({ examCode, coreResult }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const exam = getSscChslEngine(examCode);
  const core = readCore(coreResult);

  const speed = calculateSscSpeed(core, exam);
  const errors = calculateSscErrors(core, exam);
  const qualification = calculateSscQualification(speed, errors);

  const elapsedSeconds =
    Number.isFinite(core.elapsedSeconds) && core.elapsedSeconds >= 0
      ? round(core.elapsedSeconds, 3)
      : exam.durationSeconds;

  return {
    examCode,

    authority: exam.authority,
    exam: exam.exam,
    post: exam.post,

    language: exam.language,
    examType: exam.examType,

    tier: exam.tier,
    section: exam.section,

    assessmentType: "QUALIFYING_ONLY",
    calculationAvailable: true,

    // No marks are awarded.
    marks: null,

    speed,
    errors,
    qualification,

    mistakes: summarizeMistakes(core.mistakes),
    keystrokes: summarizeKeystrokes(core.keystrokes),

    test: {
      durationSeconds: exam.durationSeconds,
      elapsedSeconds,
      qualifying: exam.typing.qualifying,
      marksAddedToMerit: exam.typing.marksAddedToMerit,
    },

    verification: {
      officialCalculationAvailable: false,
      reason:
        "The configured default error threshold is used for application evaluation. Official category-specific evaluation has not been performed.",
    },

    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,

      formulaType: "SPEED_AND_ERROR_LIMIT",

      expression:
        "correctWpm >= requiredWpm AND weightedMistakes / typedWords * 100 <= allowedErrorPercentage",

      calculatedAt: new Date(),
    },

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
