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
// MAHARASHTRA DISTRICT COURT - JUNIOR CLERK
// Central Online Recruitment Process 2023
//
// From the advertisement:
//   Marathi typing : 300 words, 10 min, 30 WPM, 20 marks
//   English typing : 400 words, 10 min, 40 WPM, 20 marks
//   Passing marks  : 35% for General (7 / 20)
//                    5-point relaxation for SC / ST / OBC / SBC (6 / 20)
//   Marathi must be passed before English; English must be passed for
//   the interview.
//
// NOT in the advertisement: how typing mistakes become marks. No full/half
// mistake rule, no "N mistakes = 1 mark" rule is published. The marks formula
// below is therefore an APPLICATION formula (same as the BHC engine) and is
// reported as officialCalculationAvailable: false. Do not present it as the
// official District Court calculation.
// --------------------------------------------------

// Platform categories are OPEN and RESERVED only.
//   OPEN     = General
//   RESERVED = SC / ST / OBC / SBC (the 5-point relaxation)
const CATEGORY_GROUPS = Object.freeze(["OPEN", "RESERVED"]);

const PASSING_PERCENTAGE = Object.freeze({ OPEN: 35, RESERVED: 30 });

const MAXIMUM_MARKS = 20;

// 20 x 35% = 7, 20 x 30% = 6
const passingMarksFor = (categoryGroup) =>
  round((MAXIMUM_MARKS * PASSING_PERCENTAGE[categoryGroup]) / 100);

// Every wrong word counts in full. No half-mistake rule is published.
const MISTAKE_RULES = Object.freeze({ preset: "ALL_FULL" });

const COMMON = Object.freeze({
  authority: "MAHARASHTRA_DISTRICT_COURTS",
  exam: "Maharashtra District Court Recruitment 2023 (Central Online Recruitment Process)",
  post: "Junior Clerk",
  examType: "WORD",
  status: "PARTIALLY_VERIFIED",
  durationSeconds: 600,
  maximumMarks: MAXIMUM_MARKS,
  passingMarks: Object.freeze({
    OPEN: passingMarksFor("OPEN"),
    RESERVED: passingMarksFor("RESERVED"),
  }),
  mistakeRules: MISTAKE_RULES,
});

const DISTRICT_COURT_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.MH_DISTRICT_COURT_JUNIOR_CLERK_MARATHI]: {
    ...COMMON,
    language: "marathi",
    passageWords: 300,
    minimumWpm: 30,
    sequence: Object.freeze({ order: 1, mustPassFirst: null }),
  },

  [TYPING_EXAM_IDS.MH_DISTRICT_COURT_JUNIOR_CLERK_ENGLISH]: {
    ...COMMON,
    language: "english",
    passageWords: 400,
    minimumWpm: 40,
    // English is only for candidates who passed Marathi.
    sequence: Object.freeze({
      order: 2,
      mustPassFirst: TYPING_EXAM_IDS.MH_DISTRICT_COURT_JUNIOR_CLERK_MARATHI,
    }),
  },
});

function getDistrictCourtPolicy(examCode) {
  const policy = DISTRICT_COURT_EXAMS[examCode];

  if (!policy) {
    throw new Error(`District Court policy not found: ${examCode}`);
  }

  return policy;
}

// --------------------------------------------------
// CANDIDATE CATEGORY (OPEN / RESERVED only)
// --------------------------------------------------

function getCategoryGroup(candidateData) {
  // Demo attempts pass no candidate: judged as OPEN.
  if (candidateData == null) return "OPEN";

  if (typeof candidateData !== "object" || Array.isArray(candidateData)) {
    throw new TypeError("candidateData must be an object or null");
  }

  const categoryGroup = String(candidateData.categoryGroup || "")
    .trim()
    .toUpperCase();

  if (!CATEGORY_GROUPS.includes(categoryGroup)) {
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

  return {
    expectedWords: counts.expectedWords,
    accuracy: round(readNumber(word, "accuracy", { max: 100 })),
    correctWpm: round(readNumber(word, "correctWpm")),
    mistakes: word.mistakes ?? null,
    keystrokes: word.keystrokes ?? null,
  };
}

// --------------------------------------------------
// MARKS
// --------------------------------------------------

function calculateMarks(core, policy, categoryGroup) {
  const maximum = policy.maximumMarks;
  const obtained = round((core.accuracy / 100) * maximum);
  const minimumPassingMarks = policy.passingMarks[categoryGroup];

  return {
    obtained,
    maximum,
    percentage: core.accuracy,
    minimumPassingMarks,
    minimumPassingPercentage: PASSING_PERCENTAGE[categoryGroup],
    passed: obtained >= minimumPassingMarks,
  };
}

// --------------------------------------------------
// SPEED
// --------------------------------------------------

function calculateSpeed(core, policy) {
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
  if (passed) reasons.push("TYPING_TEST_QUALIFIED");

  return {
    type: "SPEED_AND_MINIMUM_MARKS",
    speedPassed: speed.passed,
    marksPassed: marks.passed,
    passed,
    status: passed ? "QUALIFIED" : "NOT_QUALIFIED",
    reasons,
  };
}

// --------------------------------------------------
// MAIN RESULT ENGINE
// --------------------------------------------------

function calculateDistrictCourtResult({
  examCode,
  coreResult,
  candidateData = null,
}) {
  if (!examCode) {
    throw new TypeError("examCode is required");
  }

  const policy = getDistrictCourtPolicy(examCode);
  const categoryGroup = getCategoryGroup(candidateData);
  const core = readCore(coreResult);

  const marks = calculateMarks(core, policy, categoryGroup);
  const speed = calculateSpeed(core, policy);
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

    // Marathi first, then English. Reported so the app can gate English.
    sequence: policy.sequence,

    mistakes: summarizeMistakes(core.mistakes),
    keystrokes: summarizeKeystrokes(core.keystrokes),

    test: {
      durationSeconds: policy.durationSeconds,
      passageWords: core.expectedWords,
      noticePassageWords: policy.passageWords,
      passageMatchesNotice: core.expectedWords === policy.passageWords,
      categoryGroup,
    },

    verification: {
      officialCalculationAvailable: false,
      reason:
        "The advertisement gives marks, speed and passing marks, but does not publish how typing mistakes convert to marks. The marks formula here is an application formula, not an official one.",
    },

    calculation: {
      applicationCalculationAvailable: true,
      officialCalculationAvailable: false,
      scoringBasis: "APPLICATION_ACCURACY_PROPORTIONAL",
      formulaType: "ACCURACY_PROPORTIONAL",
      expression:
        "(accuracy / 100) * 20; pass = correctWpm >= minimumWpm AND marks >= passingMarks(OPEN 7 | RESERVED 6)",
      calculatedAt: new Date(),
    },
  };
}

// --------------------------------------------------
// ENGINE REGISTRY
// --------------------------------------------------

const hasDistrictCourtExam = (id) => Boolean(DISTRICT_COURT_EXAMS[id]);

export {
  DISTRICT_COURT_EXAMS,
  CATEGORY_GROUPS,
  getDistrictCourtPolicy,
  calculateDistrictCourtResult,
  hasDistrictCourtExam,
};
