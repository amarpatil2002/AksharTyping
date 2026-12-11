import { applyTextRules } from "./textNormalization.js";

("use strict");

/**
 * Akshar AI - Core Character Result Engine
 *
 * Exam-independent CHARACTER typing metrics and analytics.
 *
 * Calculates:
 * - Unicode grapheme-based character comparison
 * - Correct, incorrect, missing and extra characters
 * - Character-level alignment and error positions
 * - Expected-text and typed-text accuracy
 * - Completion and error percentages
 * - Gross CPM and correct CPM
 * - Error frequency and distribution
 * - Passage-position analytics
 * - Cumulative performance timeline
 * - Speed and accuracy consistency
 * - Input event analytics and event replay validation
 *
 * Does not calculate exam-specific marks, pass/fail,
 * minimum CPM/WPM, qualification or negative marking.
 */

/* -------------------------------------------------------------------------- */
/* DEFAULTS AND LIMITS                                                        */
/* -------------------------------------------------------------------------- */

const DEFAULT_OPTIONS = Object.freeze({
  caseSensitive: false,
  punctuationSensitive: true,
  whitespaceSensitive: true,
  countWhitespace: true,
  locale: undefined,

  // Text rules (opt-in; the exam dispatcher enables them per exam).
  unicodeNormalization: "NFC",
  ignoreZeroWidth: false,
  normalizePunctuationVariants: false,

  frequencyLimit: 10,
  positionSections: 4,

  pauseThresholdMs: 5000,

  maxTextLength: 50000,
  maxTimelineSnapshots: 1001,
  maxInputEvents: 50000,

  // Dynamic-programming alignment uses O(N * M) time.
  // Requests exceeding this limit are rejected safely.
  maxAlignmentCells: 4000000,
});

const CHARACTER_ERROR_TYPES = Object.freeze({
  INCORRECT: "incorrect",
  MISSING: "missing",
  EXTRA: "extra",
});

const ROUNDING_PLACES = 2;

/* -------------------------------------------------------------------------- */
/* BASIC UTILITIES                                                            */
/* -------------------------------------------------------------------------- */

function round(value, places = ROUNDING_PLACES) {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** places;

  return Number(
    (Math.round((value + Number.EPSILON) * factor) / factor).toFixed(places),
  );
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;

  return Math.min(Math.max(value, min), max);
}

function percentage(numerator, denominator) {
  if (!denominator) return 0;

  return round(clamp((numerator / denominator) * 100, 0, 100));
}

function assertText(value, name, maxLength) {
  if (typeof value !== "string") {
    throw new TypeError(`${name} must be a string`);
  }

  if (value.length > maxLength) {
    throw new RangeError(`${name} exceeds the maximum allowed length`);
  }
}

function normalizeElapsedSeconds(value) {
  const seconds = Number(value);

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }

  return seconds;
}

function validateOptions(options) {
  if (
    options === null ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    return false;
  }

  for (const field of [
    "caseSensitive",
    "punctuationSensitive",
    "whitespaceSensitive",
    "countWhitespace",
    "ignoreZeroWidth",
    "normalizePunctuationVariants",
  ]) {
    if (options[field] !== undefined && typeof options[field] !== "boolean") {
      return false;
    }
  }

  if (
    options.frequencyLimit !== undefined &&
    (!Number.isInteger(options.frequencyLimit) ||
      options.frequencyLimit < 1 ||
      options.frequencyLimit > 100)
  ) {
    return false;
  }

  if (
    options.positionSections !== undefined &&
    (!Number.isInteger(options.positionSections) ||
      options.positionSections < 1 ||
      options.positionSections > 10)
  ) {
    return false;
  }

  if (options.locale !== undefined && typeof options.locale !== "string") {
    return false;
  }

  if (
    options.pauseThresholdMs !== undefined &&
    (!Number.isFinite(options.pauseThresholdMs) || options.pauseThresholdMs < 0)
  ) {
    return false;
  }

  for (const field of [
    "maxTextLength",
    "maxTimelineSnapshots",
    "maxInputEvents",
    "maxAlignmentCells",
  ]) {
    if (
      options[field] !== undefined &&
      (!Number.isInteger(options[field]) || options[field] < 1)
    ) {
      return false;
    }
  }

  return true;
}

/* -------------------------------------------------------------------------- */
/* UNICODE GRAPHEME SEGMENTATION                                              */
/* -------------------------------------------------------------------------- */

/**
 * Browser input event offsets are UTF-16 offsets.
 *
 * Character comparison and character indexes use grapheme clusters.
 * These are intentionally different coordinate systems.
 */
function characters(text, locale, unit = "GRAPHEME") {
  const value = String(text ?? "");

  // CODE_POINT: every key press counts (क्ष = क + ् + ष = 3).
  if (unit === "CODE_POINT") return Array.from(value);

  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(locale || "und", {
      granularity: "grapheme",
    });

    return Array.from(segmenter.segment(value), ({ segment }) => segment);
  }

  // Fallback preserves surrogate pairs but is not fully grapheme-aware.
  // Production deployments should use a Node runtime with Intl.Segmenter.
  return Array.from(value);
}

function countCharacters(text, locale) {
  return characters(text, locale).length;
}

/* -------------------------------------------------------------------------- */
/* NORMALIZATION                                                              */
/* -------------------------------------------------------------------------- */

function normalize(text, options = {}) {
  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  let value = applyTextRules(String(text ?? ""), config);

  if (!config.caseSensitive) {
    value = value.toLocaleLowerCase(config.locale || undefined);
  }

  if (!config.punctuationSensitive) {
    value = value.replace(/[\p{P}\p{S}]/gu, "");
  }

  // Normalize tabs, line breaks and repeated whitespace. A leading or trailing
  // space / Enter is never counted as a mistake.
  value = value.replace(/\s+/gu, " ").trim();

  if (!config.countWhitespace) {
    value = value.replace(/\s/gu, "");
  }

  return value;
}

/* -------------------------------------------------------------------------- */
/* CHARACTER ALIGNMENT                                                        */
/*                                                                            */
/* Operations:                                                                */
/* 0 = MATCH                                                                  */
/* 1 = INCORRECT / SUBSTITUTE                                                 */
/* 2 = MISSING                                                                */
/* 3 = EXTRA                                                                  */
/*                                                                            */
/* Uses two DP rows for distance calculation and a compact operation matrix  */
/* for backtracking.                                                          */
/* -------------------------------------------------------------------------- */

function compareCharacters(expected, typed, options = {}) {
  const expectedCharacters = characters(
    expected,
    options.locale,
    options.segmentationUnit,
  );

  const typedCharacters = characters(
    typed,
    options.locale,
    options.segmentationUnit,
  );

  const expectedCount = expectedCharacters.length;
  const typedCount = typedCharacters.length;

  const maxAlignmentCells =
    options.maxAlignmentCells ?? DEFAULT_OPTIONS.maxAlignmentCells;

  if ((expectedCount + 1) * (typedCount + 1) > maxAlignmentCells) {
    throw new RangeError(
      "Character alignment exceeds the configured resource limit",
    );
  }

  if (expectedCount === 0 && typedCount === 0) {
    return {
      expectedCharacters: 0,
      typedCharacters: 0,
      correctCharacters: 0,
      incorrectCharacters: 0,
      missingCharacters: 0,
      extraCharacters: 0,

      errors: {
        incorrect: [],
        missing: [],
        extra: [],
      },
    };
  }

  let previous = new Uint32Array(typedCount + 1);
  let current = new Uint32Array(typedCount + 1);

  const operations = Array.from(
    { length: expectedCount + 1 },
    () => new Uint8Array(typedCount + 1),
  );

  for (let j = 0; j <= typedCount; j += 1) {
    previous[j] = j;

    if (j > 0) {
      operations[0][j] = 3;
    }
  }

  // Where in the passage the candidate stopped: the prefix that matches the
  // typed text with the fewest mistakes. Ties go to the longer prefix.
  let reached = 0;
  let reachedCost = typedCount;

  for (let i = 1; i <= expectedCount; i += 1) {
    current[0] = i;
    operations[i][0] = 2;

    for (let j = 1; j <= typedCount; j += 1) {
      const expectedChar = expectedCharacters[i - 1];
      const typedChar = typedCharacters[j - 1];

      const same = expectedChar === typedChar;

      const substitutionCost = previous[j - 1] + (same ? 0 : 1);

      const missingCost = previous[j] + 1;
      const extraCost = current[j - 1] + 1;

      const minimum = Math.min(substitutionCost, missingCost, extraCost);

      current[j] = minimum;

      // Deterministic tie priority:
      // MATCH > SUBSTITUTE > MISSING > EXTRA.
      if (same && minimum === substitutionCost) {
        operations[i][j] = 0;
      } else if (minimum === substitutionCost) {
        operations[i][j] = 1;
      } else if (minimum === missingCost) {
        operations[i][j] = 2;
      } else {
        operations[i][j] = 3;
      }
    }

    if (current[typedCount] <= reachedCost) {
      reached = i;
      reachedCost = current[typedCount];
    }

    [previous, current] = [current, previous];
  }

  let i = expectedCount;
  let j = typedCount;

  let correctCharacters = 0;
  let incorrectCharacters = 0;
  let missingCharacters = 0;
  let extraCharacters = 0;

  const incorrectErrors = [];
  const missingErrors = [];
  const extraErrors = [];

  // Text after that point was never typed: missing, and not used for matching.
  for (; i > reached; i -= 1) {
    missingCharacters += 1;
    missingErrors.push({ index: i, character: expectedCharacters[i - 1] });
  }

  while (i > 0 || j > 0) {
    const operation = operations[i][j];

    if (operation === 0) {
      correctCharacters += 1;
      i -= 1;
      j -= 1;
      continue;
    }

    if (operation === 1) {
      incorrectCharacters += 1;

      incorrectErrors.push({
        index: i,
        typedIndex: j,

        expected: expectedCharacters[i - 1],
        typed: typedCharacters[j - 1],
      });

      i -= 1;
      j -= 1;
      continue;
    }

    if (operation === 2) {
      missingCharacters += 1;

      missingErrors.push({
        index: i,
        character: expectedCharacters[i - 1],
      });

      i -= 1;
      continue;
    }

    if (operation === 3) {
      extraCharacters += 1;

      extraErrors.push({
        index: j,
        character: typedCharacters[j - 1],
      });

      j -= 1;
      continue;
    }

    throw new Error("Unable to reconstruct character alignment");
  }

  incorrectErrors.reverse();
  missingErrors.reverse();
  extraErrors.reverse();

  const result = {
    expectedCharacters: expectedCount,
    typedCharacters: typedCount,

    correctCharacters,
    incorrectCharacters,
    missingCharacters,
    extraCharacters,

    errors: {
      incorrect: incorrectErrors,
      missing: missingErrors,
      extra: extraErrors,
    },
  };

  if (!validateCharacterCounts(result)) {
    throw new Error("Character comparison produced inconsistent counts");
  }

  return result;
}

/* -------------------------------------------------------------------------- */
/* CHARACTER COUNT VALIDATION                                                 */
/* -------------------------------------------------------------------------- */

function validateCharacterCounts(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const fields = [
    "expectedCharacters",
    "typedCharacters",
    "correctCharacters",
    "incorrectCharacters",
    "missingCharacters",
    "extraCharacters",
  ];

  for (const field of fields) {
    if (!Number.isInteger(result[field]) || result[field] < 0) {
      return false;
    }
  }

  return (
    result.correctCharacters +
      result.incorrectCharacters +
      result.missingCharacters ===
      result.expectedCharacters &&
    result.correctCharacters +
      result.incorrectCharacters +
      result.extraCharacters ===
      result.typedCharacters
  );
}

/* -------------------------------------------------------------------------- */
/* ERROR FREQUENCY                                                            */
/* -------------------------------------------------------------------------- */

function getFrequency(items, key, limit) {
  const frequency = new Map();

  for (const item of items) {
    const value = item[key];

    frequency.set(value, (frequency.get(value) || 0) + 1);
  }

  return Array.from(frequency.entries())
    .map(([character, count]) => ({
      character,
      count,
      percentage: percentage(count, items.length),
    }))
    .sort((a, b) => b.count - a.count || a.character.localeCompare(b.character))
    .slice(0, limit);
}

function calculateErrorAnalytics(counts, options = {}) {
  const limit = options.frequencyLimit ?? DEFAULT_OPTIONS.frequencyLimit;

  const totalErrors =
    counts.incorrectCharacters +
    counts.missingCharacters +
    counts.extraCharacters;

  const denominator = Math.max(
    counts.expectedCharacters,
    counts.typedCharacters,
  );

  return {
    totalErrors,

    errorRate: percentage(totalErrors, denominator),

    substitutionCount: counts.incorrectCharacters,
    deletionCount: counts.missingCharacters,
    insertionCount: counts.extraCharacters,

    errorDistribution: {
      incorrect: percentage(counts.incorrectCharacters, totalErrors),

      missing: percentage(counts.missingCharacters, totalErrors),

      extra: percentage(counts.extraCharacters, totalErrors),
    },

    mostFrequentIncorrectCharacters: getFrequency(
      counts.errors.incorrect,
      "typed",
      limit,
    ),

    mostFrequentMissingCharacters: getFrequency(
      counts.errors.missing,
      "character",
      limit,
    ),

    mostFrequentExtraCharacters: getFrequency(
      counts.errors.extra,
      "character",
      limit,
    ),
  };
}

/* -------------------------------------------------------------------------- */
/* PASSAGE POSITION ANALYTICS                                                 */
/* -------------------------------------------------------------------------- */

function calculatePositionAnalytics(
  counts,
  sectionCount = DEFAULT_OPTIONS.positionSections,
) {
  const expectedCount = counts.expectedCharacters;

  if (expectedCount === 0) {
    return {
      sectionCount,
      sections: [],
    };
  }

  const sections = [];

  for (let sectionIndex = 0; sectionIndex < sectionCount; sectionIndex += 1) {
    const startIndex = Math.floor(
      (sectionIndex * expectedCount) / sectionCount,
    );

    const endIndex = Math.floor(
      ((sectionIndex + 1) * expectedCount) / sectionCount,
    );

    const sectionExpected = endIndex - startIndex;

    const incorrect = counts.errors.incorrect.filter(
      (error) => error.index > startIndex && error.index <= endIndex,
    ).length;

    const missing = counts.errors.missing.filter(
      (error) => error.index > startIndex && error.index <= endIndex,
    ).length;

    const correct = Math.max(0, sectionExpected - incorrect - missing);

    sections.push({
      section: sectionIndex + 1,

      startIndex: startIndex + 1,
      endIndex,

      expectedCharacters: sectionExpected,
      correctCharacters: correct,
      incorrectCharacters: incorrect,
      missingCharacters: missing,

      accuracy: percentage(correct, sectionExpected),
    });
  }

  return {
    sectionCount,
    sections,

    // Extra characters have typed-text positions, not expected-text
    // passage positions. They are therefore counted separately.
    extraCharactersOutsideExpectedPositions: counts.extraCharacters,
  };
}

/* -------------------------------------------------------------------------- */
/* SPEED METRICS                                                              */
/* -------------------------------------------------------------------------- */

function calculateSpeedMetrics(counts, elapsedSeconds) {
  const elapsedMinutes = elapsedSeconds / 60;

  return {
    grossCpm:
      elapsedMinutes > 0 ? round(counts.typedCharacters / elapsedMinutes) : 0,

    correctCpm:
      elapsedMinutes > 0 ? round(counts.correctCharacters / elapsedMinutes) : 0,
  };
}

/* -------------------------------------------------------------------------- */
/* PERFORMANCE TIMELINE NORMALIZATION                                         */
/* -------------------------------------------------------------------------- */

/**
 * Supports both:
 * { elapsedMs: 60000, typedText: "..." }
 * { elapsedSeconds: 60, typedText: "..." }
 *
 * The returned elapsedMs is always in milliseconds.
 */
function normalizePerformanceTimeline(timeline, elapsedSeconds, options = {}) {
  if (timeline === undefined || timeline === null) {
    return [];
  }

  if (!Array.isArray(timeline)) {
    throw new TypeError("performanceTimeline must be an array");
  }

  if (timeline.length > options.maxTimelineSnapshots) {
    throw new RangeError("Too many performance timeline snapshots");
  }

  const normalized = [];
  let previousElapsedMs = -1;

  for (let index = 0; index < timeline.length; index += 1) {
    const snapshot = timeline[index];

    if (
      !snapshot ||
      typeof snapshot !== "object" ||
      typeof snapshot.typedText !== "string"
    ) {
      throw new TypeError(
        `Invalid performance timeline snapshot at index ${index}`,
      );
    }

    let elapsedMs;

    if (Number.isFinite(snapshot.elapsedMs)) {
      elapsedMs = snapshot.elapsedMs;
    } else if (Number.isFinite(snapshot.elapsedSeconds)) {
      elapsedMs = snapshot.elapsedSeconds * 1000;
    } else {
      throw new TypeError(`Missing snapshot elapsed time at index ${index}`);
    }

    if (
      !Number.isFinite(elapsedMs) ||
      elapsedMs < 0 ||
      elapsedMs <= previousElapsedMs
    ) {
      throw new RangeError(
        `Timeline elapsed time must increase at index ${index}`,
      );
    }

    if (snapshot.typedText.length > options.maxTextLength) {
      throw new RangeError(
        `Timeline text exceeds maximum length at index ${index}`,
      );
    }

    if (elapsedSeconds > 0 && elapsedMs > elapsedSeconds * 1000) {
      throw new RangeError(
        `Timeline snapshot exceeds attempt duration at index ${index}`,
      );
    }

    normalized.push({
      elapsedMs,
      elapsedSeconds: elapsedMs / 1000,
      typedText: snapshot.typedText,
    });

    previousElapsedMs = elapsedMs;
  }

  return normalized;
}

/* -------------------------------------------------------------------------- */
/* PERFORMANCE TIMELINE CALCULATION                                          */
/* -------------------------------------------------------------------------- */

function calculatePerformanceTimeline({
  expectedText,
  performanceTimeline,
  options = {},
}) {
  if (!Array.isArray(performanceTimeline) || performanceTimeline.length === 0) {
    return [];
  }

  const result = [];

  let previousCounts = compareCharacters(
    normalize(expectedText, options),
    "",
    options,
  );

  let previousElapsedMs = 0;

  for (let index = 0; index < performanceTimeline.length; index += 1) {
    const snapshot = performanceTimeline[index];

    const normalizedTyped = normalize(snapshot.typedText, options);

    const currentCounts = compareCharacters(
      normalize(expectedText, options),
      normalizedTyped,
      options,
    );

    const elapsedSeconds = snapshot.elapsedSeconds;
    const elapsedMinutes = elapsedSeconds / 60;

    const speedMetrics = calculateSpeedMetrics(currentCounts, elapsedSeconds);

    const point = {
      snapshot: index + 1,

      elapsedMs: snapshot.elapsedMs,
      elapsedSeconds: round(elapsedSeconds, 3),

      intervalStartMs: previousElapsedMs,
      intervalEndMs: snapshot.elapsedMs,

      intervalSeconds: round(
        (snapshot.elapsedMs - previousElapsedMs) / 1000,
        3,
      ),

      // Cumulative result at this snapshot.
      expectedCharacters: currentCounts.expectedCharacters,
      typedCharacters: currentCounts.typedCharacters,

      correctCharacters: currentCounts.correctCharacters,
      incorrectCharacters: currentCounts.incorrectCharacters,
      missingCharacters: currentCounts.missingCharacters,
      extraCharacters: currentCounts.extraCharacters,

      grossCpm: speedMetrics.grossCpm,
      correctCpm: speedMetrics.correctCpm,

      expectedCharacterAccuracy: percentage(
        currentCounts.correctCharacters,
        currentCounts.expectedCharacters,
      ),

      typedCharacterAccuracy: percentage(
        currentCounts.correctCharacters,
        currentCounts.typedCharacters,
      ),

      // Signed differences between cumulative snapshots.
      // These are not physical keystroke counts.
      netTypedCharactersChange:
        currentCounts.typedCharacters - previousCounts.typedCharacters,

      netCorrectCharactersChange:
        currentCounts.correctCharacters - previousCounts.correctCharacters,

      netIncorrectCharactersChange:
        currentCounts.incorrectCharacters - previousCounts.incorrectCharacters,

      netMissingCharactersChange:
        currentCounts.missingCharacters - previousCounts.missingCharacters,

      netExtraCharactersChange:
        currentCounts.extraCharacters - previousCounts.extraCharacters,
    };

    result.push(point);

    previousCounts = currentCounts;
    previousElapsedMs = snapshot.elapsedMs;
  }

  return result;
}

/* -------------------------------------------------------------------------- */
/* PERFORMANCE SUMMARY                                                       */
/* -------------------------------------------------------------------------- */

function calculateVariation(values) {
  if (values.length < 2) {
    return {
      standardDeviation: 0,
      coefficientOfVariation: 0,
    };
  }

  const average = values.reduce((sum, value) => sum + value, 0) / values.length;

  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    values.length;

  const standardDeviation = Math.sqrt(variance);

  return {
    standardDeviation: round(standardDeviation),

    coefficientOfVariation:
      average > 0 ? round((standardDeviation / average) * 100) : 0,
  };
}

function calculatePerformanceSummary(timeline) {
  if (!Array.isArray(timeline) || timeline.length === 0) {
    return {
      available: false,
      sampleCount: 0,

      highestGrossCpm: null,
      highestCorrectCpm: null,

      averageGrossCpm: null,
      averageCorrectCpm: null,
      averageAccuracy: null,

      speedVariation: null,
      accuracyVariation: null,

      performanceTrend: "INSUFFICIENT_DATA",
    };
  }

  const grossValues = timeline.map((point) => point.grossCpm);

  const correctValues = timeline.map((point) => point.correctCpm);

  const accuracyValues = timeline.map(
    (point) => point.expectedCharacterAccuracy,
  );

  const speedVariation = calculateVariation(correctValues);
  const accuracyVariation = calculateVariation(accuracyValues);

  let performanceTrend = "STABLE";

  if (timeline.length >= 2) {
    const first = timeline[0];
    const last = timeline[timeline.length - 1];

    if (last.correctCpm > first.correctCpm * 1.05) {
      performanceTrend = "IMPROVING";
    } else if (last.correctCpm < first.correctCpm * 0.95) {
      performanceTrend = "DECLINING";
    }
  }

  return {
    available: true,
    sampleCount: timeline.length,

    highestGrossCpm: round(Math.max(...grossValues)),
    highestCorrectCpm: round(Math.max(...correctValues)),

    averageGrossCpm: round(
      grossValues.reduce((sum, value) => sum + value, 0) / grossValues.length,
    ),

    averageCorrectCpm: round(
      correctValues.reduce((sum, value) => sum + value, 0) /
        correctValues.length,
    ),

    averageAccuracy: round(
      accuracyValues.reduce((sum, value) => sum + value, 0) /
        accuracyValues.length,
    ),

    speedVariation: speedVariation.standardDeviation,

    speedCoefficientOfVariation: speedVariation.coefficientOfVariation,

    accuracyVariation: accuracyVariation.standardDeviation,

    performanceTrend,
  };
}

/* -------------------------------------------------------------------------- */
/* INPUT EVENT REPLAY AND ANALYTICS                                           */
/* -------------------------------------------------------------------------- */

/**
 * Replays input events using browser UTF-16 offsets.
 *
 * Event offsets are applied to the current reconstructed string.
 * They must not be interpreted as grapheme indexes.
 *
 * Successful replay means the event sequence is internally consistent
 * with the submitted typedText. It does not prove physical keystrokes.
 */
function calculateInputAnalytics(inputEvents, finalTypedText, options = {}) {
  if (inputEvents === undefined || inputEvents === null) {
    return {
      available: false,
      verified: false,
      reason: "INPUT_EVENTS_NOT_PROVIDED",
    };
  }

  if (!Array.isArray(inputEvents)) {
    throw new TypeError("inputEvents must be an array");
  }

  if (inputEvents.length > options.maxInputEvents) {
    throw new RangeError("Too many input events");
  }

  if (inputEvents.length === 0) {
    return {
      available: false,
      verified: false,
      reason: "NO_INPUT_EVENTS",
    };
  }

  let reconstructedText = "";

  let previousSequence = 0;
  let previousElapsedMs = -1;

  let insertionCount = 0;
  let deletionCount = 0;
  let replacementCount = 0;

  let backspaceCount = 0;
  let forwardDeleteCount = 0;

  let insertedCharacters = 0;
  let deletedCharacters = 0;

  let correctionEvents = 0;

  let pauseCount = 0;
  let longestPauseMs = 0;
  let shortEventGapMs = 0;
  let longEventGapMs = 0;

  let firstElapsedMs = null;
  let lastElapsedMs = null;

  const countsByInputType = {};
  const countsByInputSource = {};

  const pauseThresholdMs =
    options.pauseThresholdMs ?? DEFAULT_OPTIONS.pauseThresholdMs;

  for (let index = 0; index < inputEvents.length; index += 1) {
    const event = inputEvents[index];

    if (!event || typeof event !== "object" || Array.isArray(event)) {
      throw new TypeError(`Invalid input event at index ${index}`);
    }

    const {
      sequence,
      elapsedMs,
      inputType,
      start,
      end,
      insertedText = "",
      deletedText = "",
      selectionStartAfter,
      selectionEndAfter,
      inputSource = "unknown",
    } = event;

    if (
      !Number.isInteger(sequence) ||
      sequence <= previousSequence ||
      !Number.isFinite(elapsedMs) ||
      elapsedMs < 0 ||
      elapsedMs < previousElapsedMs ||
      typeof inputType !== "string" ||
      inputType.length === 0 ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end < start ||
      typeof insertedText !== "string" ||
      typeof deletedText !== "string" ||
      typeof inputSource !== "string"
    ) {
      throw new TypeError(`Invalid input event fields at index ${index}`);
    }

    if (start > reconstructedText.length || end > reconstructedText.length) {
      throw new RangeError(
        `Input event offset is outside current text at index ${index}`,
      );
    }

    const actualDeletedText = reconstructedText.slice(start, end);

    if (actualDeletedText !== deletedText) {
      throw new Error(`Input event deletedText mismatch at index ${index}`);
    }

    const isInsertion =
      inputType.startsWith("insert") || insertedText.length > 0;

    const isDeletion = inputType.startsWith("delete") || deletedText.length > 0;

    if (!isInsertion && !isDeletion) {
      throw new TypeError(`Unsupported input operation at index ${index}`);
    }

    reconstructedText =
      reconstructedText.slice(0, start) +
      insertedText +
      reconstructedText.slice(end);

    if (reconstructedText.length > options.maxTextLength) {
      throw new RangeError("Reconstructed text exceeds maximum length");
    }

    if (
      selectionStartAfter !== undefined &&
      (!Number.isInteger(selectionStartAfter) ||
        selectionStartAfter < 0 ||
        selectionStartAfter > reconstructedText.length)
    ) {
      throw new RangeError(`Invalid selectionStartAfter at index ${index}`);
    }

    if (
      selectionEndAfter !== undefined &&
      (!Number.isInteger(selectionEndAfter) ||
        selectionEndAfter < 0 ||
        selectionEndAfter > reconstructedText.length)
    ) {
      throw new RangeError(`Invalid selectionEndAfter at index ${index}`);
    }

    countsByInputType[inputType] = (countsByInputType[inputType] || 0) + 1;

    countsByInputSource[inputSource] =
      (countsByInputSource[inputSource] || 0) + 1;

    if (isInsertion) {
      insertionCount += 1;

      insertedCharacters += countCharacters(insertedText, options.locale);
    }

    if (isDeletion) {
      deletionCount += 1;

      deletedCharacters += countCharacters(deletedText, options.locale);
    }

    if (inputType === "insertReplacementText") {
      replacementCount += 1;
      correctionEvents += 1;
    } else if (isDeletion) {
      correctionEvents += 1;
    }

    if (inputType === "deleteContentBackward") {
      backspaceCount += 1;
    }

    if (inputType === "deleteContentForward") {
      forwardDeleteCount += 1;
    }

    if (firstElapsedMs === null) {
      firstElapsedMs = elapsedMs;
    }

    if (previousElapsedMs >= 0) {
      const gap = elapsedMs - previousElapsedMs;

      if (gap > pauseThresholdMs) {
        pauseCount += 1;
        longEventGapMs += gap;
        longestPauseMs = Math.max(longestPauseMs, gap);
      } else {
        shortEventGapMs += gap;
      }
    }

    previousSequence = sequence;
    previousElapsedMs = elapsedMs;
    lastElapsedMs = elapsedMs;
  }

  const textMatchesFinal = reconstructedText === finalTypedText;

  if (!textMatchesFinal) {
    throw new Error(
      "Replayed input events do not reconstruct submitted typedText",
    );
  }

  const totalEvents = inputEvents.length;

  return {
    available: true,
    verified: true,

    totalEvents,

    insertionCount,
    deletionCount,
    replacementCount,

    backspaceCount,
    forwardDeleteCount,

    insertedCharacters,
    deletedCharacters,

    correctionEvents,

    correctionRate: percentage(correctionEvents, totalEvents),

    countsByInputType,
    countsByInputSource,

    replay: {
      reconstructedTextLength: reconstructedText.length,
      finalTextLength: finalTypedText.length,
      matchesFinalTypedText: textMatchesFinal,
    },

    timing: {
      firstEventElapsedMs: firstElapsedMs,
      lastEventElapsedMs: lastElapsedMs,

      observedEventSpanSeconds:
        firstElapsedMs !== null && lastElapsedMs !== null
          ? round((lastElapsedMs - firstElapsedMs) / 1000, 3)
          : 0,

      shortEventGapSeconds: round(shortEventGapMs / 1000, 3),

      longEventGapSeconds: round(longEventGapMs / 1000, 3),

      pauseCount,

      longestPauseSeconds: round(longestPauseMs / 1000, 3),

      pauseThresholdMs,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* RESULT VALIDATION                                                          */
/* -------------------------------------------------------------------------- */

function validateCharacterResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const text = result.textMetrics;
  const accuracy = result.accuracyMetrics;
  const speed = result.speedMetrics;
  const time = result.timeMetrics;

  if (!text || !accuracy || !speed || !time) {
    return false;
  }

  if (
    !validateCharacterCounts({
      expectedCharacters: text.expectedCharacters,
      typedCharacters: text.typedCharacters,
      correctCharacters: text.correctCharacters,
      incorrectCharacters: text.incorrectCharacters,
      missingCharacters: text.missingCharacters,
      extraCharacters: text.extraCharacters,
    })
  ) {
    return false;
  }

  const percentageFields = [
    text.completionPercentage,
    text.remainingPercentage,
    accuracy.expectedCharacterAccuracy,
    accuracy.typedCharacterAccuracy,
    accuracy.errorRate,
  ];

  if (
    percentageFields.some(
      (value) => !Number.isFinite(value) || value < 0 || value > 100,
    )
  ) {
    return false;
  }

  const numericFields = [
    speed.grossCpm,
    speed.correctCpm,
    accuracy.totalErrorCharacters,
    time.elapsedSeconds,
  ];

  if (numericFields.some((value) => !Number.isFinite(value) || value < 0)) {
    return false;
  }

  if (
    time.elapsedSeconds === 0 &&
    (speed.grossCpm !== 0 || speed.correctCpm !== 0)
  ) {
    return false;
  }

  if (
    !result.errors ||
    !Array.isArray(result.errors.incorrect) ||
    !Array.isArray(result.errors.missing) ||
    !Array.isArray(result.errors.extra)
  ) {
    return false;
  }

  if (
    result.errors.incorrect.length !== text.incorrectCharacters ||
    result.errors.missing.length !== text.missingCharacters ||
    result.errors.extra.length !== text.extraCharacters
  ) {
    return false;
  }

  for (const error of result.errors.incorrect) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      !Number.isInteger(error.typedIndex) ||
      error.typedIndex < 1 ||
      typeof error.expected !== "string" ||
      typeof error.typed !== "string"
    ) {
      return false;
    }
  }

  for (const error of result.errors.missing) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.character !== "string"
    ) {
      return false;
    }
  }

  for (const error of result.errors.extra) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.character !== "string"
    ) {
      return false;
    }
  }

  if (
    !result.errorMetrics ||
    !result.positionAnalytics ||
    !Array.isArray(result.positionAnalytics.sections)
  ) {
    return false;
  }

  if (
    result.performanceTimeline !== undefined &&
    !Array.isArray(result.performanceTimeline)
  ) {
    return false;
  }

  if (
    result.inputAnalytics &&
    typeof result.inputAnalytics.available !== "boolean"
  ) {
    return false;
  }

  return true;
}

/* -------------------------------------------------------------------------- */
/* MAIN CHARACTER RESULT                                                      */
/* -------------------------------------------------------------------------- */

function calculateCharacterResult({
  expectedText,
  typedText,
  elapsedSeconds,
  options = {},
  performanceTimeline = null,
  inputEvents = [],
}) {
  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }

  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  if (!validateOptions(options)) {
    throw new TypeError("Invalid CHARACTER engine options");
  }

  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  assertText(expectedText, "expectedText", config.maxTextLength);

  assertText(typedText, "typedText", config.maxTextLength);

  const validElapsedSeconds = normalizeElapsedSeconds(elapsedSeconds);

  const normalizedExpected = normalize(expectedText, config);

  const normalizedTyped = normalize(typedText, config);

  const counts = compareCharacters(normalizedExpected, normalizedTyped, config);

  const speedMetrics = calculateSpeedMetrics(counts, validElapsedSeconds);

  const expectedCharacterAccuracy = percentage(
    counts.correctCharacters,
    counts.expectedCharacters,
  );

  const typedCharacterAccuracy = percentage(
    counts.correctCharacters,
    counts.typedCharacters,
  );

  const completionPercentage = percentage(
    counts.correctCharacters + counts.incorrectCharacters,
    counts.expectedCharacters,
  );

  const totalErrorCharacters =
    counts.incorrectCharacters +
    counts.missingCharacters +
    counts.extraCharacters;

  const normalizedTimeline = normalizePerformanceTimeline(
    performanceTimeline,
    validElapsedSeconds,
    config,
  );

  const timeline = calculatePerformanceTimeline({
    expectedText: normalizedExpected,
    performanceTimeline: normalizedTimeline,
    options: config,
  });

  const inputAnalytics = calculateInputAnalytics(
    inputEvents,
    typedText,
    config,
  );

  const result = {
    textMetrics: {
      expectedCharacters: counts.expectedCharacters,
      typedCharacters: counts.typedCharacters,

      correctCharacters: counts.correctCharacters,
      incorrectCharacters: counts.incorrectCharacters,

      missingCharacters: counts.missingCharacters,
      extraCharacters: counts.extraCharacters,

      completionPercentage,

      remainingPercentage: round(100 - completionPercentage),
    },

    accuracyMetrics: {
      // Correct graphemes divided by expected graphemes.
      expectedCharacterAccuracy,

      // Correct graphemes divided by typed graphemes.
      typedCharacterAccuracy,

      totalErrorCharacters,

      errorRate: percentage(
        totalErrorCharacters,
        Math.max(counts.expectedCharacters, counts.typedCharacters),
      ),
    },

    speedMetrics: {
      grossCpm: speedMetrics.grossCpm,
      correctCpm: speedMetrics.correctCpm,
    },

    errorMetrics: calculateErrorAnalytics(counts, config),

    positionAnalytics: calculatePositionAnalytics(
      counts,
      config.positionSections,
    ),

    errors: counts.errors,

    timeMetrics: {
      elapsedSeconds: validElapsedSeconds,
    },

    performanceTimeline: timeline,

    performanceSummary: calculatePerformanceSummary(timeline),

    inputAnalytics,
  };

  if (!validateCharacterResult(result)) {
    throw new Error("CHARACTER result validation failed");
  }

  return result;
}

/* -------------------------------------------------------------------------- */
/* EXPORTS                                                                    */
/* -------------------------------------------------------------------------- */

export {
  DEFAULT_OPTIONS,
  CHARACTER_ERROR_TYPES,
  calculateCharacterResult,
  calculatePerformanceTimeline,
  calculatePerformanceSummary,
  calculateErrorAnalytics,
  calculatePositionAnalytics,
  calculateSpeedMetrics,
  calculateInputAnalytics,
  normalizePerformanceTimeline,
  validateCharacterResult,
  validateCharacterCounts,
  validateOptions,
  normalize,
  characters,
  countCharacters,
  compareCharacters,
};
