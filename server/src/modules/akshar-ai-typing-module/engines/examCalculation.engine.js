"use strict";

import * as bhc from "./custom-engines/bhc.engine.js";
import * as mpsc from "./custom-engines/mpsc.engine.js";
import * as rssbLdc from "./custom-engines/rssbLdc.engine.js";
import * as sscChsl from "./custom-engines/sscChsl.engine.js";

import { TYPING_LANGUAGES } from "../../../constant/typing.constants.js";

import { calculateWordResult } from "./wordResult.engine.js";
import { calculateCharacterResult } from "./characterResult.engine.js";
import { calculateHybridResult } from "./hybridResult.engine.js";

/**
 * =========================================================
 * EXAM ENGINE FAMILIES
 * =========================================================
 *
 * Every exam-specific engine family is registered here.
 *
 * Adding a new exam family should only require adding
 * its engine module here.
 */

const FAMILIES = Object.freeze([bhc, mpsc, rssbLdc, sscChsl]);

/**
 * =========================================================
 * ENGINE CONFIGURATION
 * =========================================================
 */

/**
 * Find exam configuration from examCode.
 *
 * examCode is the exam-specific identifier.
 *
 */
function getExamConfig(examCode) {
  if (typeof examCode !== "string" || !examCode.trim()) {
    throw new TypeError("examCode is required");
  }

  const normalizedExamCode = examCode.trim();

  if (bhc.hasBhcExam?.(normalizedExamCode)) {
    return bhc.getBhcPolicy(normalizedExamCode);
  }

  if (mpsc.hasMpscExam?.(normalizedExamCode)) {
    return mpsc.getMpscPolicy(normalizedExamCode);
  }

  /**
   * RSSB LDC
   *
   * Updated to engine terminology.
   */
  if (rssbLdc.hasRssbLdcEngine?.(normalizedExamCode)) {
    return rssbLdc.getRssbLdcEngine(normalizedExamCode);
  }

  if (sscChsl.hasSscChslEngine?.(normalizedExamCode)) {
    return sscChsl.getSscChslEngine(normalizedExamCode);
  }

  throw new Error(`Unknown exam code: ${normalizedExamCode}`);
}

/**
 * Check whether an exam engine exists.
 */
function hasExamEngine(examCode) {
  if (typeof examCode !== "string" || !examCode.trim()) {
    return false;
  }

  const normalizedExamCode = examCode.trim();

  return FAMILIES.some(
    (family) =>
      family.hasBhcExam?.(normalizedExamCode) ||
      family.hasMpscExam?.(normalizedExamCode) ||
      family.hasRssbLdcEngine?.(normalizedExamCode) ||
      family.hasSscChslEngine?.(normalizedExamCode),
  );
}

/**
 * =========================================================
 * LANGUAGE VALIDATION
 * =========================================================
 */

function normalizeLanguage(language) {
  if (typeof language !== "string") {
    return undefined;
  }

  return language.trim().toLowerCase();
}

function getLanguageConfig(language) {
  const normalizedLanguage = normalizeLanguage(language);

  if (!normalizedLanguage) {
    return undefined;
  }

  const languageConfig = TYPING_LANGUAGES[normalizedLanguage];

  if (!languageConfig && normalizedLanguage !== "bilingual") {
    throw new TypeError(`Unsupported typing language: ${language}`);
  }

  return languageConfig;
}

/**
 * =========================================================
 * CORE RESULT
 * =========================================================
 *
 * Universal result structure:
 *
 * WORD:
 *
 * {
 *   word: {
 *     expectedWords,
 *     typedWords,
 *     correctWords,
 *     incorrectWords,
 *     missingWords,
 *     extraWords,
 *     accuracy,
 *     grossWpm,
 *     correctWpm,
 *     elapsedSeconds
 *   },
 *   character: null,
 *   hybrid: null
 * }
 *
 * CHARACTER:
 *
 * {
 *   word: null,
 *   character: {
 *     ...
 *   },
 *   hybrid: null
 * }
 *
 * HYBRID:
 *
 * {
 *   word: {
 *     ...
 *   },
 *   character: {
 *     ...
 *   },
 *   hybrid: {
 *     ...
 *   }
 * }
 *
 * IMPORTANT:
 * The core engine does NOT calculate:
 *
 * - marks
 * - pass/fail
 * - minimum speed
 * - qualification
 * - official negative marking
 */

function calculateCoreResultByType({
  examCode,
  examType,
  language,
  expectedText,
  typedText,
  elapsedSeconds,
  performanceTimeline = null,
  options = {},
}) {
  if (typeof examCode !== "string" || !examCode.trim()) {
    throw new TypeError("examCode is required");
  }

  /**
   * Resolve exam configuration through examCode.
   */
  const examConfig = getExamConfig(examCode);

  /**
   * The engine configuration must agree
   * with the active exam record.
   */
  const configuredExamType = examConfig.examType;

  if (configuredExamType && examType && configuredExamType !== examType) {
    throw new Error(
      `Exam type ${examType} does not match exam ${examCode} configuration ${configuredExamType}`,
    );
  }

  const effectiveExamType = configuredExamType || examType;

  if (!effectiveExamType) {
    throw new TypeError(`Exam type is not configured for exam ${examCode}`);
  }

  /**
   * =======================================================
   * COUNTING CONFIGURATION
   * =======================================================
   */

  const configuredCounting = examConfig.counting || {};

  const configuredWordCounting = examConfig.wordCounting || {};

  const configuredCharacterCounting = examConfig.characterCounting || {};

  const configuredHybridCounting = examConfig.hybridCounting || {};

  const effectiveOptions = {
    ...configuredCounting,
    ...options,
  };

  /**
   * =======================================================
   * LANGUAGE CONFIGURATION
   * =======================================================
   */

  const languageConfig = getLanguageConfig(language || examConfig.language);

  if (languageConfig && effectiveOptions.locale === undefined) {
    effectiveOptions.locale = languageConfig.code;
  }

  const input = {
    expectedText,
    typedText,
    elapsedSeconds,
    performanceTimeline,
  };

  /**
   * =======================================================
   * WORD CORE ENGINE
   * =======================================================
   */

  if (effectiveExamType === "WORD") {
    const wordOptions = {
      ...configuredWordCounting,
      ...effectiveOptions,
    };

    const wordResult = calculateWordResult({
      ...input,
      options: wordOptions,
    });

    return {
      word: wordResult,

      character: null,

      hybrid: null,
    };
  }

  /**
   * =======================================================
   * CHARACTER CORE ENGINE
   * =======================================================
   */

  if (effectiveExamType === "CHARACTER") {
    const characterOptions = {
      ...configuredCharacterCounting,
      ...effectiveOptions,
    };

    const characterResult = calculateCharacterResult({
      ...input,
      options: characterOptions,
    });

    return {
      word: null,

      character: characterResult,

      hybrid: null,
    };
  }

  /**
   * =======================================================
   * HYBRID CORE ENGINE
   * =======================================================
   */

  if (effectiveExamType === "HYBRID") {
    const hybridOptions = {
      ...configuredHybridCounting,
      ...effectiveOptions,
    };

    const wordOptions = {
      ...configuredWordCounting,
      ...hybridOptions,
    };

    const characterOptions = {
      ...configuredCharacterCounting,
      ...hybridOptions,
    };

    const hybridResult = calculateHybridResult({
      ...input,
      wordOptions,
      characterOptions,
    });

    return {
      word: hybridResult.word ?? null,

      character: hybridResult.character ?? null,

      hybrid: hybridResult,
    };
  }

  throw new TypeError(`Unsupported exam type: ${effectiveExamType}`);
}

/**
 * =========================================================
 * EXAM-SPECIFIC RESULT
 * =========================================================
 */

function calculateExamResult({ examCode, coreResult, user = null }) {
  if (typeof examCode !== "string" || !examCode.trim()) {
    throw new Error("examCode is required");
  }

  if (!coreResult || typeof coreResult !== "object") {
    throw new Error("coreResult is required");
  }

  const examConfig = getExamConfig(examCode);

  const examType = examConfig.examType;

  /**
   * Adapt core result for exam engine.
   */
  const examEngineInput =
    examType === "WORD"
      ? coreResult.word
      : examType === "CHARACTER"
        ? coreResult.character
        : coreResult;

  if (!examEngineInput) {
    throw new Error(`Core result for ${examType} exam is missing`);
  }

  /**
   * =======================================================
   * BOMBAY HIGH COURT
   * =======================================================
   */

  if (bhc.hasBhcExam?.(examCode)) {
    return bhc.calculateBhcResult({
      examCode,
      coreResult: examEngineInput,
      user,
    });
  }

  /**
   * =======================================================
   * MPSC
   * =======================================================
   */

  if (mpsc.hasMpscExam?.(examCode)) {
    return mpsc.calculateMpscResult({
      examCode,
      coreResult: examEngineInput,
      candidateData: user,
    });
  }

  /**
   * =======================================================
   * RSSB LDC / JUNIOR ASSISTANT
   * =======================================================
   */

  if (rssbLdc.hasRssbLdcEngine?.(examCode)) {
    return rssbLdc.calculateRssbLdcResult({
      examCode,
      coreResult: examEngineInput,
      user,
    });
  }

  if (sscChsl.hasSscChslEngine?.(examCode)) {
    return sscChsl.calculateSscChslResult({
      examCode,
      coreResult: examEngineInput,
      user,
    });
  }

  throw new Error(`Exam calculation not registered for code: ${examCode}`);
}

/**
 * =========================================================
 * EXAM REGISTRIES
 * =========================================================
 */

const BHC_EXAMS = bhc.BHC_EXAMS;

const MPSC_EXAMS = mpsc.MPSC_EXAMS;

const RSSB_LDC_ENGINES = rssbLdc.RSSB_LDC_ENGINES;

const SSC_CHSL_ENGINES = sscChsl.SSC_CHSL_ENGINES;

/**
 * =========================================================
 * EXPORTS
 * =========================================================
 */

export {
  calculateCoreResultByType,
  calculateExamResult,
  hasExamEngine,
  getExamConfig,
  BHC_EXAMS,
  MPSC_EXAMS,
  RSSB_LDC_ENGINES,
  SSC_CHSL_ENGINES,
};
