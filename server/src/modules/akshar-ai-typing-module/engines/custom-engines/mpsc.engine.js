import { TYPING_EXAM_IDS } from "../../config/examIds.js";

// --------------------------------------------------
// EXAM POLICIES
// Based on MPSC Group C 2022/2023 skill-test scheme.
// --------------------------------------------------

const MPSC_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_ENGLISH]: {
    authority: "MPSC",
    exam: "MPSC Group C",
    post: "Clerk-Typist",

    language: "english",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",

    durationSeconds: 600,

    target: {
      unit: "WPM",
      minimum: 40,
    },

    counting: {
      wordMethod: "SPACE_SEPARATED",
      caseSensitive: true,
      punctuationSensitive: true,
    },

    errorLimits: {
      OPEN: 7,
      RESERVED: 10,
    },

    marks: {
      enabled: false,
    },

    officialSource: {
      url: "https://mpsc.gov.in/",
    },
  },

  [TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_MARATHI]: {
    authority: "MPSC",
    exam: "MPSC Group C",
    post: "Clerk-Typist",

    language: "marathi",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",

    durationSeconds: 600,

    target: {
      unit: "WPM",
      minimum: 30,
    },

    counting: {
      wordMethod: "SPACE_SEPARATED",
      caseSensitive: false,
      punctuationSensitive: true,
    },

    errorLimits: {
      OPEN: 7,
      RESERVED: 10,
    },

    marks: {
      enabled: false,
    },

    officialSource: {
      url: "https://mpsc.gov.in/",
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

// --------------------------------------------------
// CORE RESULT
// --------------------------------------------------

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

// --------------------------------------------------
// POLICY
// --------------------------------------------------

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
// CORE RESULT VALIDATION
// --------------------------------------------------

function validateCoreResult(word) {
  const fields = [
    "expectedWords",
    "typedWords",
    "correctWords",
    "incorrectWords",
    "missingWords",
    "extraWords",
  ];

  const result = {};

  for (const field of fields) {
    const value = Number(word[field]);

    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`Invalid core result field: ${field}`);
    }

    result[field] = value;
  }

  // Expected word count must be available for
  // calculating the error percentage.
  if (result.expectedWords <= 0) {
    throw new Error("Expected word count must be greater than zero.");
  }

  // Validate expected word calculation.
  if (
    result.correctWords + result.incorrectWords + result.missingWords !==
    result.expectedWords
  ) {
    throw new Error("Expected word counts are inconsistent.");
  }

  // Validate typed word calculation.
  if (
    result.correctWords + result.incorrectWords + result.extraWords !==
    result.typedWords
  ) {
    throw new Error("Typed word counts are inconsistent.");
  }

  const grossWpm = Number(word.grossWpm);
  if (!Number.isFinite(grossWpm) || grossWpm < 0) {
    throw new Error("Invalid grossWpm in core result");
  }
  result.grossWpm = grossWpm;

  return result;
}

// --------------------------------------------------
// SPEED CALCULATION
// --------------------------------------------------

function calculateMpscSpeed(core, policy) {
  const grossWpm = core.grossWpm;

  const passed = grossWpm >= policy.target.minimum;

  return {
    value: grossWpm,
    unit: "WPM",

    required: policy.target.minimum,

    passed,
  };
}

// --------------------------------------------------
// ERROR CALCULATION
// --------------------------------------------------

function calculateMpscErrors(core, policy, categoryGroup) {
  const allowedPercentage = policy.errorLimits[categoryGroup];

  if (!Number.isFinite(allowedPercentage)) {
    throw new Error(
      `MPSC error limit not configured for category: ${categoryGroup}`,
    );
  }

  // One incorrect word, one missing word or one extra word
  // is counted as one word-level error.
  const totalErrors = core.incorrectWords + core.missingWords + core.extraWords;

  // Calculate allowed errors from the actual passage length.
  const maximumErrors = Math.floor(
    (core.expectedWords * allowedPercentage) / 100,
  );

  const errorPercentage = round((totalErrors / core.expectedWords) * 100);

  const minimumCorrectWords = core.expectedWords - maximumErrors;

  const correctWordsPassed = core.correctWords >= minimumCorrectWords;

  const errorPassed = totalErrors <= maximumErrors && correctWordsPassed;

  return {
    count: totalErrors,

    allowedCount: maximumErrors,

    percentage: errorPercentage,
    allowedPercentage,

    correctWords: core.correctWords,
    requiredCorrectWords: minimumCorrectWords,

    correctWordsPassed,

    passed: errorPassed,
  };
}

// --------------------------------------------------
// QUALIFICATION
// --------------------------------------------------

function calculateMpscQualification(speed, errors) {
  const passed = speed.passed && errors.passed;

  const reasons = [];

  if (!speed.passed) {
    reasons.push("MINIMUM_TYPING_SPEED_NOT_MET");
  }

  if (!errors.passed) {
    reasons.push("ERROR_LIMIT_EXCEEDED");
  }

  if (!errors.correctWordsPassed) {
    reasons.push("MINIMUM_CORRECT_WORDS_NOT_MET");
  }

  if (passed) {
    reasons.push("TYPING_TEST_QUALIFIED");
  }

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

function calculateMpscResult({
  examCode,
  coreResult,
  candidateData: user = null,
}) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const policy = getMpscPolicy(examCode);

  const category = getMpscCategory(user);

  const word = getWordCoreResult(coreResult);

  const core = validateCoreResult(word);

  const speed = calculateMpscSpeed(core, policy);

  const errors = calculateMpscErrors(core, policy, category);

  const qualification = calculateMpscQualification(speed, errors);

  return {
    // Exam identity.
    examCode,

    authority: policy.authority,
    exam: policy.exam,
    post: policy.post,

    language: policy.language,
    examType: policy.examType,
    policyStatus: policy.status,

    // Assessment.
    assessmentType: "QUALIFYING_ONLY",
    calculationAvailable: true,

    // No typing-test marks.
    marks: null,

    // Speed assessment.
    speed,

    // Error assessment.
    errors,

    // Qualification.
    qualification,

    // Test information.
    test: {
      durationSeconds: policy.durationSeconds,
      passageWords: core.expectedWords,
      categoryGroup: category,
    },

    // Verification.
    verification: {
      officialCalculationAvailable: false,

      reason:
        "Implements the documented 2022/2023 MPSC skill-test criteria. Applicability must be verified against the specific recruitment notification.",
    },

    // Calculation metadata.
    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,

      formulaType: "SPEED_AND_ERROR_LIMIT",

      expression:
        "grossWpm >= minimumWpm AND totalErrors <= allowedErrors AND correctWords >= minimumCorrectWords",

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

// --------------------------------------------------
// EXPORTS
// --------------------------------------------------

export { MPSC_EXAMS, getMpscPolicy, calculateMpscResult, hasMpscExam };
