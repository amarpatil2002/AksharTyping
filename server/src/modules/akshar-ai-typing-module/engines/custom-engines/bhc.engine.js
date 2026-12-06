import { TYPING_EXAM_IDS } from "../../config/examIds.js";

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

function getBhcPolicy(examCode) {
  const policy = BHC_EXAMS[examCode];

  if (!policy) {
    throw new Error(`BHC policy not found: ${examCode}`);
  }

  return policy;
}

function validateCoreResult(coreResult) {
  const word = getWordCoreResult(coreResult);

  const fields = [
    "expectedWords",
    "typedWords",
    "correctWords",
    "incorrectWords",
    "missingWords",
    "extraWords",
  ];

  const counts = {};

  for (const field of fields) {
    const value = Number(word[field]);

    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`Invalid core result field: ${field}`);
    }

    counts[field] = value;
  }

  if (
    counts.correctWords + counts.incorrectWords + counts.missingWords !==
    counts.expectedWords
  ) {
    throw new Error("Expected word counts are inconsistent");
  }

  if (
    counts.correctWords + counts.incorrectWords + counts.extraWords !==
    counts.typedWords
  ) {
    throw new Error("Typed word counts are inconsistent");
  }

  const accuracy = Number(word.accuracy);
  const correctWpm = Number(word.correctWpm);

  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    throw new Error("Invalid accuracy");
  }

  if (!Number.isFinite(correctWpm) || correctWpm < 0) {
    throw new Error("Invalid typing speed");
  }

  return {
    accuracy: round(accuracy),
    correctWpm: round(correctWpm),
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

  if (!speed.passed) {
    reasons.push("MINIMUM_SPEED_NOT_MET");
  }

  if (!marks.passed) {
    reasons.push("MINIMUM_PASSING_MARKS_NOT_MET");
  }

  if (passed) {
    reasons.push("APPLICATION_QUALIFICATION_PASSED");
  }

  return {
    passed,
    status: passed ? "QUALIFIED" : "NOT_QUALIFIED",
    reasons,
  };
}

// --------------------------------------------------
// MAIN BHC RESULT ENGINE
// --------------------------------------------------

function calculateBhcResult({ examCode, coreResult, user = null }) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const policy = getBhcPolicy(examCode);
  const core = validateCoreResult(coreResult);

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
