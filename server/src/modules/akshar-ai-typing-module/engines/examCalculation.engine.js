// "use strict";

// import * as bhc from "./custom-engines/bhc.engine.js";
// import * as mpsc from "./custom-engines/mpsc.engine.js";
// import * as rssbLdc from "./custom-engines/rssbLdc.engine.js";
// import * as sscChsl from "./custom-engines/sscChsl.engine.js";

// import { TYPING_LANGUAGES } from "../../../constant/typing.constants.js";

// import { calculateWordResult } from "./wordResult.engine.js";
// import { calculateCharacterResult } from "./characterResult.engine.js";
// import { calculateHybridResult } from "./hybridResult.engine.js";

// /**
//  * =========================================================
//  * EXAM ENGINE FAMILIES
//  * =========================================================
//  *
//  * Every exam-specific engine family is registered here.
//  *
//  * Adding a new exam family should only require adding
//  * its engine module here.
//  */

// const FAMILIES = Object.freeze([bhc, mpsc, rssbLdc, sscChsl]);

// /**
//  * =========================================================
//  * ENGINE CONFIGURATION
//  * =========================================================
//  */

// /**
//  * Find exam configuration from examCode.
//  *
//  * examCode is the exam-specific identifier.
//  *
//  */
// function getExamConfig(examCode) {
//   if (typeof examCode !== "string" || !examCode.trim()) {
//     throw new TypeError("examCode is required");
//   }

//   const normalizedExamCode = examCode.trim();

//   if (bhc.hasBhcExam?.(normalizedExamCode)) {
//     return bhc.getBhcPolicy(normalizedExamCode);
//   }

//   if (mpsc.hasMpscExam?.(normalizedExamCode)) {
//     return mpsc.getMpscPolicy(normalizedExamCode);
//   }

//   /**
//    * RSSB LDC
//    *
//    * Updated to engine terminology.
//    */
//   if (rssbLdc.hasRssbLdcEngine?.(normalizedExamCode)) {
//     return rssbLdc.getRssbLdcEngine(normalizedExamCode);
//   }

//   if (sscChsl.hasSscChslEngine?.(normalizedExamCode)) {
//     return sscChsl.getSscChslEngine(normalizedExamCode);
//   }

//   throw new Error(`Unknown exam code: ${normalizedExamCode}`);
// }

// /**
//  * Check whether an exam engine exists.
//  */
// function hasExamEngine(examCode) {
//   if (typeof examCode !== "string" || !examCode.trim()) {
//     return false;
//   }

//   const normalizedExamCode = examCode.trim();

//   return FAMILIES.some(
//     (family) =>
//       family.hasBhcExam?.(normalizedExamCode) ||
//       family.hasMpscExam?.(normalizedExamCode) ||
//       family.hasRssbLdcEngine?.(normalizedExamCode) ||
//       family.hasSscChslEngine?.(normalizedExamCode),
//   );
// }

// /**
//  * =========================================================
//  * LANGUAGE VALIDATION
//  * =========================================================
//  */

// function normalizeLanguage(language) {
//   if (typeof language !== "string") {
//     return undefined;
//   }

//   return language.trim().toLowerCase();
// }

// function getLanguageConfig(language) {
//   const normalizedLanguage = normalizeLanguage(language);

//   if (!normalizedLanguage) {
//     return undefined;
//   }

//   const languageConfig = TYPING_LANGUAGES[normalizedLanguage];

//   if (!languageConfig && normalizedLanguage !== "bilingual") {
//     throw new TypeError(`Unsupported typing language: ${language}`);
//   }

//   return languageConfig;
// }

// function getElapsedSeconds(value) {
//   if (Number.isFinite(value)) {
//     return value;
//   }

//   if (Number.isFinite(value?.elapsedSeconds)) {
//     return value.elapsedSeconds;
//   }

//   if (Number.isFinite(value?.elapsedMs)) {
//     return value.elapsedMs / 1000;
//   }

//   return null;
// }

// function normalizePerformanceTimeline(performanceTimeline) {
//   if (performanceTimeline === null || performanceTimeline === undefined) {
//     return null;
//   }

//   if (!Array.isArray(performanceTimeline)) {
//     throw new TypeError("performanceTimeline must be an array");
//   }

//   return performanceTimeline.map((snapshot) => {
//     const elapsedSeconds = getElapsedSeconds(snapshot);

//     if (
//       !snapshot ||
//       typeof snapshot !== "object" ||
//       !Number.isFinite(elapsedSeconds) ||
//       elapsedSeconds <= 0 ||
//       typeof snapshot.typedText !== "string"
//     ) {
//       throw new TypeError("Invalid performance timeline snapshot");
//     }

//     return {
//       // WORD consumes elapsedMs; CHARACTER and HYBRID consume elapsedSeconds.
//       elapsedMs: elapsedSeconds * 1000,
//       elapsedSeconds,
//       typedText: snapshot.typedText,
//     };
//   });
// }

// function getLatestInputElapsed(performanceTimeline, inputEvents) {
//   let latestElapsedSeconds = null;

//   for (const entries of [performanceTimeline, inputEvents]) {
//     if (!Array.isArray(entries)) continue;

//     for (const entry of entries) {
//       const elapsedSeconds = getElapsedSeconds(entry);

//       if (
//         Number.isFinite(elapsedSeconds) &&
//         elapsedSeconds >= 0 &&
//         (latestElapsedSeconds === null || elapsedSeconds > latestElapsedSeconds)
//       ) {
//         latestElapsedSeconds = elapsedSeconds;
//       }
//     }
//   }

//   return latestElapsedSeconds;
// }

// /**
//  * =========================================================
//  * CORE RESULT
//  * =========================================================
//  *
//  * Universal result structure:
//  *
//  * WORD:
//  *
//  * {
//  *   word: {
//  *     expectedWords,
//  *     typedWords,
//  *     correctWords,
//  *     incorrectWords,
//  *     missingWords,
//  *     extraWords,
//  *     accuracy,
//  *     grossWpm,
//  *     correctWpm,
//  *     elapsedSeconds
//  *   },
//  *   character: null,
//  *   hybrid: null
//  * }
//  *
//  * CHARACTER:
//  *
//  * {
//  *   word: null,
//  *   character: {
//  *     ...
//  *   },
//  *   hybrid: null
//  * }
//  *
//  * HYBRID:
//  *
//  * {
//  *   word: {
//  *     ...
//  *   },
//  *   character: {
//  *     ...
//  *   },
//  *   hybrid: {
//  *     ...
//  *   }
//  * }
//  *
//  * IMPORTANT:
//  * The core engine does NOT calculate:
//  *
//  * - marks
//  * - pass/fail
//  * - minimum speed
//  * - qualification
//  * - official negative marking
//  */

// function calculateCoreResultByType({
//   examCode,
//   examType,
//   language,
//   expectedText,
//   typedText,
//   elapsedSeconds,
//   performanceTimeline = [],
//   inputEvents = [],
//   options = {},
// }) {
//   // -------------------------------------------------------
//   // VALIDATE INPUT
//   // -------------------------------------------------------

//   if (typeof examCode !== "string" || !examCode.trim()) {
//     throw new TypeError("examCode is required");
//   }

//   if (typeof expectedText !== "string") {
//     throw new TypeError("expectedText must be a string");
//   }

//   if (typeof typedText !== "string") {
//     throw new TypeError("typedText must be a string");
//   }

//   if (!Array.isArray(inputEvents)) {
//     throw new TypeError("inputEvents must be an array");
//   }

//   if (!Array.isArray(performanceTimeline) && performanceTimeline !== null) {
//     throw new TypeError("performanceTimeline must be an array or null");
//   }

//   // -------------------------------------------------------
//   // RESOLVE EXAM CONFIGURATION
//   // -------------------------------------------------------

//   const normalizedExamCode = examCode.trim();
//   const examConfig = getExamConfig(normalizedExamCode);
//   const configuredExamType = examConfig.examType;

//   if (configuredExamType && examType && configuredExamType !== examType) {
//     throw new Error(
//       `Exam type ${examType} does not match exam ${normalizedExamCode} configuration ${configuredExamType}`,
//     );
//   }

//   const effectiveExamType = configuredExamType || examType;

//   if (!effectiveExamType) {
//     throw new TypeError(
//       `Exam type is not configured for exam ${normalizedExamCode}`,
//     );
//   }

//   if (!["WORD", "CHARACTER", "HYBRID"].includes(effectiveExamType)) {
//     throw new TypeError(`Unsupported exam type: ${effectiveExamType}`);
//   }

//   // -------------------------------------------------------
//   // NORMALIZE PERFORMANCE TIMELINE
//   // -------------------------------------------------------

//   const normalizedPerformanceTimeline =
//     normalizePerformanceTimeline(performanceTimeline) ?? [];

//   // -------------------------------------------------------
//   // ELAPSED TIME
//   // -------------------------------------------------------

//   const effectiveElapsedSeconds =
//     Number.isFinite(elapsedSeconds) && elapsedSeconds > 0
//       ? elapsedSeconds
//       : (getLatestInputElapsed(normalizedPerformanceTimeline, inputEvents) ??
//         0);

//   if (
//     !Number.isFinite(effectiveElapsedSeconds) ||
//     effectiveElapsedSeconds < 0
//   ) {
//     throw new TypeError("Invalid elapsedSeconds");
//   }

//   // -------------------------------------------------------
//   // COMMON INPUT FOR ALL CORE ENGINES
//   // -------------------------------------------------------

//   const commonInput = {
//     expectedText,
//     typedText,
//     elapsedSeconds: effectiveElapsedSeconds,

//     // Cumulative snapshots use elapsedSeconds.
//     performanceTimeline: normalizedPerformanceTimeline,

//     // Frontend event timestamps remain elapsedMs.
//     // Browser offsets remain UTF-16 offsets.
//     inputEvents,
//   };

//   // -------------------------------------------------------
//   // COUNTING CONFIGURATION
//   // -------------------------------------------------------

//   const configuredCounting = examConfig.counting || {};
//   const configuredWordCounting = examConfig.wordCounting || {};
//   const configuredCharacterCounting = examConfig.characterCounting || {};
//   const configuredHybridCounting = examConfig.hybridCounting || {};

//   const effectiveOptions = {
//     ...configuredCounting,
//     ...options,
//   };

//   // -------------------------------------------------------
//   // LANGUAGE CONFIGURATION
//   // -------------------------------------------------------

//   const languageConfig = getLanguageConfig(language || examConfig.language);

//   if (languageConfig && effectiveOptions.locale === undefined) {
//     effectiveOptions.locale = languageConfig.code;
//   }

//   // -------------------------------------------------------
//   // WORD ENGINE OPTIONS
//   // -------------------------------------------------------

//   const wordOptions = {
//     ...configuredWordCounting,
//     ...effectiveOptions,
//   };

//   // -------------------------------------------------------
//   // CHARACTER ENGINE OPTIONS
//   // -------------------------------------------------------

//   const characterOptions = {
//     ...configuredCharacterCounting,
//     ...effectiveOptions,
//   };

//   // -------------------------------------------------------
//   // HYBRID ENGINE OPTIONS
//   // -------------------------------------------------------

//   const hybridOptions = {
//     ...configuredHybridCounting,
//     ...effectiveOptions,
//   };

//   const hybridWordOptions = {
//     ...configuredWordCounting,
//     ...hybridOptions,
//   };

//   const hybridCharacterOptions = {
//     ...configuredCharacterCounting,
//     ...hybridOptions,
//   };

//   if (effectiveExamType === "WORD") {
//     const wordResult = calculateWordResult({
//       ...commonInput,
//       options: wordOptions,
//     });
//     const characterResult = calculateCharacterResult({
//       ...commonInput,
//       options: characterOptions,
//     });

//     return {
//       word: wordResult,
//       character: characterResult,
//       hybrid: null,
//     };
//   }

//   if (effectiveExamType === "CHARACTER") {
//     const characterResult = calculateCharacterResult({
//       ...commonInput,
//       options: characterOptions,
//     });

//     return {
//       word: null,
//       character: characterResult,
//       hybrid: null,
//     };
//   }

//   if (effectiveExamType === "HYBRID") {
//     const hybridResult = calculateHybridResult({
//       ...commonInput,
//       wordOptions: hybridWordOptions,
//       characterOptions: hybridCharacterOptions,
//     });

//     return {
//       word: hybridResult.word ?? null,
//       character: hybridResult.character ?? null,
//       hybrid: hybridResult,
//     };
//   }

//   throw new TypeError(`Unsupported exam type: ${effectiveExamType}`);
// }

// /**
//  * =========================================================
//  * EXAM-SPECIFIC RESULT
//  * =========================================================
//  */

// function calculateExamResult({ examCode, coreResult, user = null }) {
//   if (typeof examCode !== "string" || !examCode.trim()) {
//     throw new Error("examCode is required");
//   }

//   if (!coreResult || typeof coreResult !== "object") {
//     throw new Error("coreResult is required");
//   }

//   const examConfig = getExamConfig(examCode);

//   const examType = examConfig.examType;

//   /**
//    * Adapt core result for exam engine.
//    */
//   const examEngineInput =
//     examType === "WORD"
//       ? coreResult.word
//       : examType === "CHARACTER"
//         ? coreResult.character
//         : coreResult;

//   if (!examEngineInput) {
//     throw new Error(`Core result for ${examType} exam is missing`);
//   }

//   /**
//    * =======================================================
//    * BOMBAY HIGH COURT
//    * =======================================================
//    */

//   if (bhc.hasBhcExam?.(examCode)) {
//     return bhc.calculateBhcResult({
//       examCode,
//       coreResult: examEngineInput,
//       user,
//     });
//   }

//   /**
//    * =======================================================
//    * MPSC
//    * =======================================================
//    */

//   if (mpsc.hasMpscExam?.(examCode)) {
//     return mpsc.calculateMpscResult({
//       examCode,
//       coreResult: examEngineInput,
//       candidateData: user,
//     });
//   }

//   /**
//    * =======================================================
//    * RSSB LDC / JUNIOR ASSISTANT
//    * =======================================================
//    */

//   if (rssbLdc.hasRssbLdcEngine?.(examCode)) {
//     return rssbLdc.calculateRssbLdcResult({
//       examCode,
//       coreResult: examEngineInput,
//       user,
//     });
//   }

//   if (sscChsl.hasSscChslEngine?.(examCode)) {
//     return sscChsl.calculateSscChslResult({
//       examCode,
//       coreResult: examEngineInput,
//       user,
//     });
//   }

//   throw new Error(`Exam calculation not registered for code: ${examCode}`);
// }

// /**
//  * =========================================================
//  * EXAM REGISTRIES
//  * =========================================================
//  */

// const BHC_EXAMS = bhc.BHC_EXAMS;

// const MPSC_EXAMS = mpsc.MPSC_EXAMS;

// const RSSB_LDC_ENGINES = rssbLdc.RSSB_LDC_ENGINES;

// const SSC_CHSL_ENGINES = sscChsl.SSC_CHSL_ENGINES;

// /**
//  * =========================================================
//  * EXPORTS
//  * =========================================================
//  */

// export {
//   calculateCoreResultByType,
//   calculateExamResult,
//   hasExamEngine,
//   getExamConfig,
//   BHC_EXAMS,
//   MPSC_EXAMS,
//   RSSB_LDC_ENGINES,
//   SSC_CHSL_ENGINES,
// };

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
 * Character comparison cost is (expected length x typed length). The engine
 * default of 4,000,000 cells rejects a normal 10-minute passage of about
 * 2,400+ characters. 25,000,000 cells allows ~5,000 characters per side and
 * costs about one byte per cell, so memory stays small.
 */
const CHARACTER_ENGINE_LIMITS = Object.freeze({
  maxAlignmentCells: 25_000_000,
});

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

function getElapsedSeconds(value) {
  if (Number.isFinite(value)) {
    return value;
  }

  if (Number.isFinite(value?.elapsedSeconds)) {
    return value.elapsedSeconds;
  }

  if (Number.isFinite(value?.elapsedMs)) {
    return value.elapsedMs / 1000;
  }

  return null;
}

function normalizePerformanceTimeline(performanceTimeline) {
  if (performanceTimeline === null || performanceTimeline === undefined) {
    return null;
  }

  if (!Array.isArray(performanceTimeline)) {
    throw new TypeError("performanceTimeline must be an array");
  }

  return performanceTimeline.map((snapshot) => {
    const elapsedSeconds = getElapsedSeconds(snapshot);

    if (
      !snapshot ||
      typeof snapshot !== "object" ||
      !Number.isFinite(elapsedSeconds) ||
      elapsedSeconds <= 0 ||
      typeof snapshot.typedText !== "string"
    ) {
      throw new TypeError("Invalid performance timeline snapshot");
    }

    return {
      // WORD consumes elapsedMs; CHARACTER and HYBRID consume elapsedSeconds.
      elapsedMs: elapsedSeconds * 1000,
      elapsedSeconds,
      typedText: snapshot.typedText,
    };
  });
}

function getLatestInputElapsed(performanceTimeline, inputEvents) {
  let latestElapsedSeconds = null;

  for (const entries of [performanceTimeline, inputEvents]) {
    if (!Array.isArray(entries)) continue;

    for (const entry of entries) {
      const elapsedSeconds = getElapsedSeconds(entry);

      if (
        Number.isFinite(elapsedSeconds) &&
        elapsedSeconds >= 0 &&
        (latestElapsedSeconds === null || elapsedSeconds > latestElapsedSeconds)
      ) {
        latestElapsedSeconds = elapsedSeconds;
      }
    }
  }

  return latestElapsedSeconds;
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
  performanceTimeline = [],
  inputEvents = [],
  options = {},
}) {
  // -------------------------------------------------------
  // VALIDATE INPUT
  // -------------------------------------------------------

  if (typeof examCode !== "string" || !examCode.trim()) {
    throw new TypeError("examCode is required");
  }

  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }

  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  if (!Array.isArray(inputEvents)) {
    throw new TypeError("inputEvents must be an array");
  }

  if (!Array.isArray(performanceTimeline) && performanceTimeline !== null) {
    throw new TypeError("performanceTimeline must be an array or null");
  }

  // -------------------------------------------------------
  // RESOLVE EXAM CONFIGURATION
  // -------------------------------------------------------

  const normalizedExamCode = examCode.trim();
  const examConfig = getExamConfig(normalizedExamCode);
  const configuredExamType = examConfig.examType;

  if (configuredExamType && examType && configuredExamType !== examType) {
    throw new Error(
      `Exam type ${examType} does not match exam ${normalizedExamCode} configuration ${configuredExamType}`,
    );
  }

  const effectiveExamType = configuredExamType || examType;

  if (!effectiveExamType) {
    throw new TypeError(
      `Exam type is not configured for exam ${normalizedExamCode}`,
    );
  }

  if (!["WORD", "CHARACTER", "HYBRID"].includes(effectiveExamType)) {
    throw new TypeError(`Unsupported exam type: ${effectiveExamType}`);
  }

  // -------------------------------------------------------
  // NORMALIZE PERFORMANCE TIMELINE
  // -------------------------------------------------------

  const normalizedPerformanceTimeline =
    normalizePerformanceTimeline(performanceTimeline) ?? [];

  // -------------------------------------------------------
  // ELAPSED TIME
  // -------------------------------------------------------

  const effectiveElapsedSeconds =
    Number.isFinite(elapsedSeconds) && elapsedSeconds > 0
      ? elapsedSeconds
      : (getLatestInputElapsed(normalizedPerformanceTimeline, inputEvents) ??
        0);

  if (
    !Number.isFinite(effectiveElapsedSeconds) ||
    effectiveElapsedSeconds < 0
  ) {
    throw new TypeError("Invalid elapsedSeconds");
  }

  // -------------------------------------------------------
  // COMMON INPUT FOR ALL CORE ENGINES
  // -------------------------------------------------------

  const commonInput = {
    expectedText,
    typedText,
    elapsedSeconds: effectiveElapsedSeconds,

    // Cumulative snapshots use elapsedSeconds.
    performanceTimeline: normalizedPerformanceTimeline,

    // Frontend event timestamps remain elapsedMs.
    // Browser offsets remain UTF-16 offsets.
    inputEvents,
  };

  // -------------------------------------------------------
  // COUNTING CONFIGURATION
  // -------------------------------------------------------

  const configuredCounting = examConfig.counting || {};
  const configuredWordCounting = examConfig.wordCounting || {};
  const configuredCharacterCounting = examConfig.characterCounting || {};
  const configuredHybridCounting = examConfig.hybridCounting || {};

  const effectiveOptions = {
    ...configuredCounting,
    ...options,
  };

  // -------------------------------------------------------
  // LANGUAGE CONFIGURATION
  // -------------------------------------------------------

  const languageConfig = getLanguageConfig(language || examConfig.language);

  if (languageConfig && effectiveOptions.locale === undefined) {
    effectiveOptions.locale = languageConfig.code;
  }

  // -------------------------------------------------------
  // WORD ENGINE OPTIONS
  // -------------------------------------------------------

  const wordOptions = {
    ...configuredWordCounting,
    ...effectiveOptions,
  };

  // -------------------------------------------------------
  // CHARACTER ENGINE OPTIONS
  // -------------------------------------------------------

  const characterOptions = {
    ...CHARACTER_ENGINE_LIMITS,
    ...configuredCharacterCounting,
    ...effectiveOptions,
  };

  // -------------------------------------------------------
  // HYBRID ENGINE OPTIONS
  // -------------------------------------------------------

  const hybridOptions = {
    ...configuredHybridCounting,
    ...effectiveOptions,
  };

  const hybridWordOptions = {
    ...configuredWordCounting,
    ...hybridOptions,
  };

  const hybridCharacterOptions = {
    ...CHARACTER_ENGINE_LIMITS,
    ...configuredCharacterCounting,
    ...hybridOptions,
  };

  if (effectiveExamType === "WORD") {
    const wordResult = calculateWordResult({
      ...commonInput,
      options: wordOptions,
    });
    const characterResult = calculateCharacterResult({
      ...commonInput,
      options: characterOptions,
    });

    return {
      word: wordResult,
      character: characterResult,
      hybrid: null,
    };
  }

  if (effectiveExamType === "CHARACTER") {
    const characterResult = calculateCharacterResult({
      ...commonInput,
      options: characterOptions,
    });

    return {
      word: null,
      character: characterResult,
      hybrid: null,
    };
  }

  if (effectiveExamType === "HYBRID") {
    const hybridResult = calculateHybridResult({
      ...commonInput,
      wordOptions: hybridWordOptions,
      characterOptions: hybridCharacterOptions,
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
