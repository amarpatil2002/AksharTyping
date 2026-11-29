"use strict";

import { calculatePolicyMarks } from "../marks.js";
import { TYPING_EXAM_IDS } from "../../config/examIds.js";

const BHC_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.BHC_CLERK_ENGLISH]: {
    authority: "BOMBAY_HIGH_COURT",

    exam: "Bombay High Court Clerk",

    post: "Clerk",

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
      caseSensitive: false,
      punctuationSensitive: true,
    },

    qualification: {
      type: "MINIMUM_SPEED_AND_PASSING_MARKS",
      minimumWpm: 40,
      minimumPassingMarks: 10,
    },

    /*
     * Application scoring only.
     *
     * This formula is NOT claimed to be the official
     * Bombay High Court marks formula.
     */
    marks: {
      enabled: true,
      maximum: 20,

      formulaType: "ACCURACY_PROPORTIONAL",

      formula: {
        expression: "(accuracy / 100) * maximumMarks",
      },
    },

    formula: {
      /*
       * false = official BHC marks formula is not verified.
       */
      officialEnabled: false,

      grossWpm: "typedWords / timeMinutes",

      netWpm: "coreResult.correctWpm",

      accuracy: "coreResult.accuracy",

      marks: "(coreResult.accuracy / 100) * maximumMarks",

      qualification:
        "correctWpm >= minimumWpm AND marksObtained >= minimumPassingMarks",
    },

    officialSource: {
      url: "https://bombayhighcourt.gov.in/",
    },

    verificationNote:
      "Application scoring is proportional accuracy out of 20. This is not treated as the official BHC marks formula until verified.",
  },

  [TYPING_EXAM_IDS.BHC_CLERK_MARATHI]: {
    authority: "BOMBAY_HIGH_COURT",

    exam: "Bombay High Court Clerk",

    post: "Clerk",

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

    qualification: {
      type: "MINIMUM_SPEED_AND_PASSING_MARKS",
      minimumWpm: 30,
      minimumPassingMarks: 10,
    },

    /*
     * Application scoring only.
     *
     * This formula is NOT claimed to be the official
     * Bombay High Court marks formula.
     */
    marks: {
      enabled: true,
      maximum: 20,

      formulaType: "ACCURACY_PROPORTIONAL",

      formula: {
        expression: "(accuracy / 100) * maximumMarks",
      },
    },

    formula: {
      officialEnabled: false,

      grossWpm: "typedWords / timeMinutes",

      netWpm: "coreResult.correctWpm",

      accuracy: "coreResult.accuracy",

      marks: "(coreResult.accuracy / 100) * maximumMarks",

      qualification:
        "correctWpm >= minimumWpm AND marksObtained >= minimumPassingMarks",
    },

    officialSource: {
      url: "https://bombayhighcourt.gov.in/",
    },

    verificationNote:
      "Application scoring is proportional accuracy out of 20. This is not treated as the official BHC marks formula until verified.",
  },
});

function getBhcPolicy(engineId) {
  const policy = BHC_EXAMS[engineId];

  if (!policy) {
    throw new Error(`BHC policy not found: ${engineId}`);
  }

  return policy;
}

function calculateBhcResult({ engineId, coreResult, policy }) {
  if (!coreResult || typeof coreResult !== "object") {
    throw new TypeError("coreResult is required for BHC calculation");
  }

  const p = policy || getBhcPolicy(engineId);

  /*
   * Prevent accidental calculation using a policy
   * belonging to another BHC engine.
   */
  /*
   * Calculate application marks from the policy.
   *
   * The marks utility is responsible for:
   *   - validating marks configuration
   *   - calculating maximum marks
   *   - calculating percentage
   *   - reporting whether the formula is officially verified
   */
  const marks = calculatePolicyMarks(p, () => {
    if (p.marks?.formulaType === "ACCURACY_PROPORTIONAL") {
      const accuracy = Number(coreResult.accuracy) || 0;

      const maximumMarks = Number(p.marks.maximum) || 0;

      return (accuracy / 100) * maximumMarks;
    }

    return null;
  });

  const correctWpm = Number(coreResult.correctWpm) || 0;

  const minimumWpm = Number(p.qualification?.minimumWpm) || 0;

  const minimumPassingMarks = Number(p.qualification?.minimumPassingMarks) || 0;

  const speedPassed = correctWpm >= minimumWpm;

  const marksObtained =
    marks.marksObtained != null && Number.isFinite(Number(marks.marksObtained))
      ? Number(marks.marksObtained)
      : null;

  const maximumMarks =
    marks.maximumMarks != null && Number.isFinite(Number(marks.maximumMarks))
      ? Number(marks.maximumMarks)
      : null;

  const percentage =
    marks.percentage != null && Number.isFinite(Number(marks.percentage))
      ? Number(marks.percentage)
      : null;

  /*
   * Marks qualification is only possible when
   * the application has successfully calculated marks.
   */
  const marksPassed =
    marksObtained !== null ? marksObtained >= minimumPassingMarks : false;

  /*
   * BHC application qualification:
   *
   *   minimum WPM
   *   AND
   *   minimum passing marks
   *
   * This is the configured application rule.
   */
  const passed = marks.officialCalculationAvailable
    ? speedPassed && marksPassed
    : null;

  return {
    engineId,


    language: p.language,

    examType: p.examType,

    /*
     * Core result
     */
    expectedWords: coreResult.expectedWords,

    typedWords: coreResult.typedWords,

    correctWords: coreResult.correctWords,

    incorrectWords: coreResult.incorrectWords,

    missingWords: coreResult.missingWords,

    extraWords: coreResult.extraWords,

    accuracy: coreResult.accuracy,

    grossWpm: coreResult.grossWpm,

    correctWpm: coreResult.correctWpm,

    /*
     * Exam-specific marks
     */
    marksObtained,

    maximumMarks,

    percentage,

    /*
     * Exam-specific qualification
     */
    minimumWpm,

    minimumPassingMarks,

    speedPassed,

    marksPassed,

    passed,

    /*
     * Official calculation status comes
     * directly from marks.js.
     *
     * With the current policy:
     *
     * officialCalculationAvailable = false
     */
    officialCalculationAvailable: marks.officialCalculationAvailable,

    officialCalculationReason: marks.officialCalculationReason,

    /*
     * Audit information.
     */
    calculation: {
      formulaType: p.marks?.formulaType ?? null,

      expression: p.marks?.formula?.expression ?? null,

      officialEnabled: p.formula?.officialEnabled === true,
    },
  };
}

const hasBhcExam = (id) => Boolean(BHC_EXAMS[id]);

export {
  BHC_EXAMS,
  getBhcPolicy,
  calculateBhcResult,
  hasBhcExam,
};
