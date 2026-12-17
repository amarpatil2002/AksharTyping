"use strict";

import * as bhc from "./custom-engines/bhc.engine.js";
import * as districtCourt from "./custom-engines/districtCourt.engine.js";
import * as mpsc from "./custom-engines/mpsc.engine.js";
import * as rssbLdc from "./custom-engines/rssbLdc.engine.js";
import * as sscChsl from "./custom-engines/sscChsl.engine.js";

import { LANGUAGE_META } from "../config/constants.js";

import { calculateWordResult } from "./wordResult.engine.js";
import { calculateCharacterResult } from "./characterResult.engine.js";
import { calculateHybridResult } from "./hybridResult.engine.js";
import {
  calculateKeystrokeMetrics,
  resolveKeystrokeRules,
} from "./keystroke.engine.js";
import {
  calculateMistakes,
  resolveMistakeRules,
  rulesFromCounting,
} from "./mistake.engine.js";

/**
 * =========================================================
 * EXAM ENGINE FAMILIES
 * =========================================================
 *
 * Every exam-specific engine family is registered here, once.
 * Adding a new exam family means adding one entry to this list.
 *
 * Each family supplies:
 *   has(examCode)         does this family own the exam?
 *   getPolicy(examCode)   its policy (examType, mistakeRules, ...)
 *   calculate(input)      its verdict from the core result
 */

const FAMILIES = Object.freeze([
  {
    id: "BHC",
    has: bhc.hasBhcExam,
    getPolicy: bhc.getBhcPolicy,
    calculate: ({ examCode, coreResult, user, context }) =>
      bhc.calculateBhcResult({ examCode, coreResult, user, context }),
  },
  {
    id: "MH_DISTRICT_COURT",
    has: districtCourt.hasDistrictCourtExam,
    getPolicy: districtCourt.getDistrictCourtPolicy,
    calculate: ({ examCode, coreResult, user, context }) =>
      districtCourt.calculateDistrictCourtResult({
        examCode,
        coreResult,
        candidateData: user,
        context,
      }),
  },
  {
    id: "MPSC",
    has: mpsc.hasMpscExam,
    getPolicy: mpsc.getMpscPolicy,
    calculate: ({ examCode, coreResult, user, context }) =>
      mpsc.calculateMpscResult({
        examCode,
        coreResult,
        candidateData: user,
        context,
      }),
  },
  {
    id: "RSSB_LDC",
    has: rssbLdc.hasRssbLdcEngine,
    getPolicy: rssbLdc.getRssbLdcEngine,
    calculate: ({ examCode, coreResult, user, context }) =>
      rssbLdc.calculateRssbLdcResult({ examCode, coreResult, user, context }),
  },
  {
    id: "SSC_CHSL",
    has: sscChsl.hasSscChslEngine,
    getPolicy: sscChsl.getSscChslEngine,
    calculate: ({ examCode, coreResult, user, context }) =>
      sscChsl.calculateSscChslResult({ examCode, coreResult, user, context }),
  },
]);

function findFamily(examCode) {
  if (typeof examCode !== "string" || !examCode.trim()) return null;

  const code = examCode.trim();

  return FAMILIES.find((family) => family.has(code)) ?? null;
}

/**
 * Character comparison cost is (expected length x typed length). The engine
 * default of 4,000,000 cells rejects a normal 10-minute passage of about
 * 2,400+ characters. 25,000,000 cells allows ~5,000 characters per side and
 * costs about one byte per cell, so memory stays small.
 */
const CHARACTER_ENGINE_LIMITS = Object.freeze({
  maxAlignmentCells: 49_000_000,
});

// Each snapshot is a full text comparison, so long timelines are thinned.
const MAX_TIMELINE_POINTS = 30;

function thinTimeline(timeline) {
  if (timeline.length <= MAX_TIMELINE_POINTS) return timeline;

  const step = timeline.length / MAX_TIMELINE_POINTS;

  return Array.from(
    { length: MAX_TIMELINE_POINTS },
    (_, index) => timeline[Math.ceil((index + 1) * step) - 1],
  );
}

/**
 * =========================================================
 * ENGINE CONFIGURATION
 * =========================================================
 */

/**
 * Find exam configuration (policy) from examCode.
 */
function getExamConfig(examCode) {
  if (typeof examCode !== "string" || !examCode.trim()) {
    throw new TypeError("examCode is required");
  }

  const code = examCode.trim();
  const family = findFamily(code);

  if (!family) {
    throw new Error(`Unknown exam code: ${code}`);
  }

  return family.getPolicy(code);
}

/**
 * Admin-side check: an exam whose code belongs to an exam engine must match
 * that engine's policy (language, exam type, duration). Returns a list of
 * problems; an empty list means the exam is fine. Exams without an engine
 * are always fine.
 */
function validateExamAgainstEngine(exam) {
  const code = typeof exam?.code === "string" ? exam.code.trim() : "";
  const family = findFamily(code);
  if (!family) return [];

  const policy = family.getPolicy(code);
  const problems = [];

  const language = exam.textMetadata?.language;
  if (policy.language && language && language !== policy.language) {
    problems.push(`language must be "${policy.language}" for ${code}`);
  }
  if (policy.examType && exam.examType && exam.examType !== policy.examType) {
    problems.push(`examType must be "${policy.examType}" for ${code}`);
  }
  if (
    policy.durationSeconds &&
    Number.isFinite(Number(exam.durationSeconds)) &&
    Number(exam.durationSeconds) !== policy.durationSeconds
  ) {
    problems.push(
      `durationSeconds must be ${policy.durationSeconds} for ${code}`,
    );
  }

  return problems;
}

/**
 * Check whether an exam engine exists.
 */
function hasExamEngine(examCode) {
  return findFamily(examCode) !== null;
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

// All supported languages come from config/constants.js. An unlisted language
// (e.g. "bilingual") is still calculated, with the default Unicode locale.
function getLanguageConfig(language) {
  return LANGUAGE_META[normalizeLanguage(language)];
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
 * TEXT COUNTING DEFAULTS
 * =========================================================
 *
 * Order of precedence (last wins):
 *
 *   1. defaults below (language / exam text settings)
 *   2. the exam engine policy   (policy.counting)
 *   3. the exam document        (exam.countingRules, editable in the database)
 *   4. options passed by the caller
 *
 * Defaults:
 *   - caseSensitive: true for Latin script (capital letters are mistakes in
 *     English typing tests), false for scripts without case.
 *   - ignoreZeroWidth: from exam.keystrokeRules (default true). ZWJ, ZWNJ
 *     and BOM are not key presses.
 *   - normalizePunctuationVariants: true. Curly quotes and long dashes are not
 *     typeable on an exam keyboard, so they must not count as mistakes.
 *   - unicodeNormalization: from exam.textMetadata (default NFC).
 */
function toPlainObject(value) {
  if (value && typeof value.toObject === "function") return value.toObject();
  return value && typeof value === "object" ? value : {};
}

function getTextCountingDefaults({ exam, language, keystrokeRules }) {
  const textMetadata = toPlainObject(exam?.textMetadata);
  const script = String(textMetadata.script || "").toLowerCase();
  const normalizedLanguage = String(language || textMetadata.language || "")
    .trim()
    .toLowerCase();

  const isCasedScript =
    script === "latin" || (!script && normalizedLanguage === "english");

  return {
    caseSensitive: isCasedScript,
    ignoreZeroWidth: keystrokeRules.ignoreZeroWidth,
    normalizePunctuationVariants: true,
    unicodeNormalization: textMetadata.unicodeNormalization || "NFC",
  };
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
  // Optional exam document (lean). Supplies keystrokeRules, countingRules and
  // textMetadata so the calculation follows the exam's own configuration.
  exam = null,
  // Layout the candidate typed with, e.g. "INSCRIPT".
  keyboardLayout = null,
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
  // An exam without a custom engine still gets a core result.
  const examConfig = hasExamEngine(normalizedExamCode)
    ? getExamConfig(normalizedExamCode)
    : {};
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
    performanceTimeline: thinTimeline(normalizedPerformanceTimeline),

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

  const keystrokeRules = resolveKeystrokeRules(exam?.keystrokeRules);

  const effectiveOptions = {
    ...getTextCountingDefaults({
      exam,
      language: language || examConfig.language,
      keystrokeRules,
    }),
    ...configuredCounting,
    ...toPlainObject(exam?.countingRules),
    ...options,
  };

  // -------------------------------------------------------
  // LANGUAGE CONFIGURATION
  // -------------------------------------------------------

  const languageConfig = getLanguageConfig(language || examConfig.language);

  if (languageConfig && effectiveOptions.locale === undefined) {
    effectiveOptions.locale = languageConfig.code;
  }

  // "Character" means the same thing in every engine: the exam's keystroke unit.
  effectiveOptions.segmentationUnit = keystrokeRules.unit;

  // What was actually applied. Saved with the result for later explanation.
  // Layout: the caller's, else the exam's only allowed layout. Without a
  // layout, countShift and keyCosts have nothing to apply to.
  const examLayouts = toPlainObject(exam?.textMetadata).keyboardLayouts;
  const allowedLayouts = Array.isArray(examLayouts) ? examLayouts : [];
  const effectiveKeyboardLayout =
    keyboardLayout ?? (allowedLayouts.length === 1 ? allowedLayouts[0] : null);

  const counting = {
    segmentationUnit: effectiveOptions.segmentationUnit,
    caseSensitive: effectiveOptions.caseSensitive,
    punctuationSensitive: effectiveOptions.punctuationSensitive ?? true,
    whitespaceSensitive: effectiveOptions.whitespaceSensitive ?? false,
    unicodeNormalization: effectiveOptions.unicodeNormalization,
    keyboardLayout: effectiveKeyboardLayout,
    locale: effectiveOptions.locale ?? null,
  };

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

  // Key depressions (KDPH). Always calculated: the exam's keystrokeRules are
  // used when the exam document is given, the defaults otherwise.
  const keystrokes = {
    ...calculateKeystrokeMetrics({
      expectedText,
      typedText,
      elapsedSeconds: effectiveElapsedSeconds,
      rules: keystrokeRules,
      caseSensitive: effectiveOptions.caseSensitive,
      locale: effectiveOptions.locale,
      keyboardLayout: effectiveKeyboardLayout,
      // WORD exams pair words first, so letters never match across words.
      byWord: effectiveExamType === "WORD",
      // Exam data that must reach the keystroke count too.
      punctuationSensitive: effectiveOptions.punctuationSensitive ?? true,
      normalizePunctuationVariants:
        effectiveOptions.normalizePunctuationVariants ?? true,
      unicodeNormalization: effectiveOptions.unicodeNormalization,
    }),
    rulesSource: exam?.keystrokeRules ? "EXAM" : "DEFAULT",
    keyboardLayoutSource: keyboardLayout
      ? "CANDIDATE"
      : effectiveKeyboardLayout
        ? "EXAM"
        : "NONE",
    // false: the candidate used a layout the exam does not list.
    keyboardLayoutAllowed:
      !effectiveKeyboardLayout ||
      allowedLayouts.length === 0 ||
      allowedLayouts.includes(effectiveKeyboardLayout),
  };

  // Full / half mistakes, for every exam type.
  // Rule priority (last wins):
  //   engine defaults < counting options < exam engine policy < exam document
  const mistakeRules = resolveMistakeRules(
    rulesFromCounting(wordOptions),
    examConfig.mistakeRules,
    exam?.mistakeRules,
  );

  // An exam that judges by mistakes cannot run without them.
  if (examConfig.requiresMistakes === true) mistakeRules.enabled = true;

  const mistakes = calculateMistakes({
    expectedText,
    typedText,
    options: wordOptions,
    rules: mistakeRules,
    elapsedSeconds: effectiveElapsedSeconds,
    keystrokes,
  });

  if (effectiveExamType === "WORD") {
    // In WORD exams, incorrect-character counts come from calculateWordResult's
    // substituted-word comparisons; a separate character result is not used.
    const wordResult = calculateWordResult({
      ...commonInput,
      options: wordOptions,
    });
    // const characterResult = calculateCharacterResult({
    //   ...commonInput,
    //   options: characterOptions,
    // });

    return {
      word: wordResult,
      // character: characterResult,
      hybrid: null,
      keystrokes,
      mistakes,
      counting,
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
      keystrokes,
      mistakes,
      counting,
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
      keystrokes,
      mistakes,
      counting,
    };
  }

  throw new TypeError(`Unsupported exam type: ${effectiveExamType}`);
}

/**
 * =========================================================
 * EXAM-SPECIFIC RESULT
 * =========================================================
 */

// context: everything an exam engine may need
// { exam, specification, passage, language, keyboardLayout,
//   durationSeconds, elapsedSeconds, candidateInputs }
// Add new fields where the context is built; engines read what they need.
function calculateExamResult({
  examCode,
  coreResult,
  user = null,
  context = {},
}) {
  if (typeof examCode !== "string" || !examCode.trim()) {
    throw new Error("examCode is required");
  }

  if (!coreResult || typeof coreResult !== "object") {
    throw new Error("coreResult is required");
  }

  // No custom engine yet: the core result is saved without an exam verdict.
  const family = findFamily(examCode);
  if (!family) return null;

  const { examType } = family.getPolicy(examCode.trim());

  // The exam engines also receive keystrokes (KDPH) and full / half mistakes.
  const withCoreExtras = (part) =>
    part
      ? {
          ...part,
          keystrokes: coreResult.keystrokes ?? null,
          mistakes: coreResult.mistakes ?? null,
        }
      : part;

  const examEngineInput =
    examType === "WORD"
      ? withCoreExtras(coreResult.word)
      : examType === "CHARACTER"
        ? withCoreExtras(coreResult.character)
        : coreResult;

  if (!examEngineInput) {
    throw new Error(`Core result for ${examType} exam is missing`);
  }

  return family.calculate({
    examCode: examCode.trim(),
    coreResult: examEngineInput,
    user,
    context,
  });
}

/**
 * =========================================================
 * EXAM REGISTRIES
 * =========================================================
 */

const BHC_EXAMS = bhc.BHC_EXAMS;

const DISTRICT_COURT_EXAMS = districtCourt.DISTRICT_COURT_EXAMS;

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
  validateExamAgainstEngine,
  BHC_EXAMS,
  DISTRICT_COURT_EXAMS,
  MPSC_EXAMS,
  RSSB_LDC_ENGINES,
  SSC_CHSL_ENGINES,
};
