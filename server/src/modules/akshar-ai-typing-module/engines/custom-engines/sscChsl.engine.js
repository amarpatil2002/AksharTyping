"use strict";

import { TYPING_EXAM_IDS } from "../../config/examIds.js";

/**
 * SSC CHSL LDC/JSA Typing Engine
 *
 * This engine is responsible only for SSC CHSL-specific evaluation.
 *
 * Core typing calculations remain in the generic core engine.
 *
 * SSC CHSL LDC/JSA:
 * - English: 35 WPM
 * - Hindi: 30 WPM
 * - Duration: 10 minutes
 * - Typing test is qualifying
 * - No marks are awarded for the typing test
 * - No marks-based negative marking
 *
 * Practice/default evaluation:
 * - 7% maximum error percentage
 *
 * Official published thresholds:
 * - UR: 7%
 * - Other applicable categories: 10%
 *
 * Category is intentionally NOT required from the student.
 */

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

      /*
       * Generic practice/default threshold.
       * We use the strictest published threshold so that
       * the simulator does not require category information.
       */
      errorLimitPercentage: 7,

      /*
       * Kept for future official/category-aware evaluation.
       * Not required in the normal student flow.
       */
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

      /*
       * Generic practice/default threshold.
       */
      errorLimitPercentage: 7,

      /*
       * Kept for future official/category-aware evaluation.
       */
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

function getSscChslEngine(engineId) {
  const exam = SSC_CHSL_ENGINES[engineId];

  if (!exam) {
    throw new Error(`SSC CHSL engine not found: ${engineId}`);
  }

  return exam;
}

/**
 * Safely obtains the WORD core result.
 *
 * Supports both:
 *
 * coreResult.word
 *
 * and direct word result.
 */
function getWordResult(coreResult) {
  const wordResult = coreResult?.word ?? coreResult;

  if (!wordResult || typeof wordResult !== "object") {
    throw new Error("Valid WORD core result is required");
  }

  return wordResult;
}

/**
 * Calculate SSC typing error percentage.
 *
 * Current generic core result provides:
 * - incorrect
 * - missing
 * - extra
 *
 * Correct words are intentionally not returned individually.
 */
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

  const typedWords = Math.max(0, Number(wordResult.typedWords) || 0);

  if (typedWords === 0) {
    return 0;
  }

  const errorPercentage = (totalMistakes / typedWords) * 100;

  return Number(errorPercentage.toFixed(decimalPlaces));
}

/**
 * Calculate SSC CHSL LDC/JSA result.
 *
 * This does NOT calculate marks.
 *
 * The typing test is a qualifying test:
 *
 * speedQualified && errorQualified
 *                ↓
 *             PASS
 */
function calculateSscChslResult({ engineId, coreResult, elapsedSeconds }) {
  if (!engineId) {
    throw new Error("engineId is required");
  }

  if (!coreResult) {
    throw new Error("coreResult is required");
  }

  const exam = getSscChslEngine(engineId);
  const wordResult = getWordResult(coreResult);

  const requiredWpm = exam.typing.requiredWpm;

  const achievedWpm = Math.max(0, Number(wordResult.correctWpm) || 0);

  const grossWpm = Math.max(0, Number(wordResult.grossWpm) || 0);

  const typedWords = Math.max(0, Number(wordResult.typedWords) || 0);

  const errorPercentage = calculateSscErrorPercentage(
    wordResult,
    exam.typing.errorDecimalPlaces,
  );

  const allowedErrorPercentage = exam.typing.errorLimitPercentage;

  const speedQualified = achievedWpm >= requiredWpm;

  const errorQualified = errorPercentage <= allowedErrorPercentage;

  const qualified = speedQualified && errorQualified;

  const effectiveElapsedSeconds =
    Number.isFinite(Number(elapsedSeconds)) && Number(elapsedSeconds) >= 0
      ? Number(elapsedSeconds)
      : exam.durationSeconds;

  return {
    qualified,

    status: qualified ? "PASS" : "FAIL",

    /*
     * SSC CHSL LDC/JSA typing is qualifying.
     * It does not contribute marks to merit.
     */
    marks: null,
    maximumMarks: null,
    percentage: null,

    requiredWpm,
    achievedWpm,
    grossWpm,

    typedWords,

    errorPercentage,
    allowedErrorPercentage,

    speedQualified,
    errorQualified,

    durationSeconds: effectiveElapsedSeconds,

    qualifying: true,
    marksAddedToMerit: false,
  };
}

function hasSscChslEngine(engineId) {
  return Boolean(SSC_CHSL_ENGINES[engineId]);
}

export {
  SSC_CHSL_ENGINES,
  getSscChslEngine,
  calculateSscChslResult,
  hasSscChslEngine,
};
