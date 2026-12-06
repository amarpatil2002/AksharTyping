"use strict";

/**
 * Akshar AI - Core Character Result Engine
 *
 * Responsible only for generic CHARACTER-based typing metrics.
 *
 * Responsible for:
 *   - Expected character count
 *   - Typed character count
 *   - Correct character count
 *   - Incorrect character count
 *   - Missing character count
 *   - Extra character count
 *   - Error details with indexes
 *   - Accuracy
 *   - Gross CPM
 *   - Correct CPM
 *   - Elapsed time
 *   - Optional performance timeline
 *
 * NOT responsible for:
 *   - Exam-specific marks
 *   - Pass/fail
 *   - Minimum CPM/WPM
 *   - Exam qualification
 *   - Negative marking
 *   - Official exam formulas
 *   - Exam-specific scoring
 */

const CORE_CHARACTER_ENGINE_VERSION = "1.3.0";

const graphemeSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, {
        granularity: "grapheme",
      })
    : null;

const DEFAULT_OPTIONS = Object.freeze({
  caseSensitive: false,
  punctuationSensitive: true,
  whitespaceSensitive: true,
  locale: undefined,

  /**
   * When true, whitespace participates in character comparison.
   * When false, whitespace is removed before comparison.
   */
  countWhitespace: true,
});

/**
 * Safely round a finite number.
 */
function round(value, places = 2) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const factor = 10 ** places;

  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;

  return Number.isFinite(rounded) ? rounded : 0;
}

/**
 * Clamp a number to a range.
 */
function clamp(value, min, max) {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}

/**
 * Normalize text for character comparison.
 *
 * Rules:
 * - Unicode NFC normalization
 * - Optional case normalization
 * - Optional punctuation/symbol normalization
 * - Whitespace normalization
 * - Optional whitespace removal
 */
function normalize(text, options = {}) {
  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  let value = String(text ?? "").normalize("NFC");

  if (!config.caseSensitive) {
    value = value.toLocaleLowerCase(config.locale || undefined);
  }

  if (!config.punctuationSensitive) {
    value = value.replace(/[\p{P}\p{S}]/gu, " ");
  }

  /*
   * Character exams normally preserve whitespace
   * when countWhitespace=true.
   *
   * Newlines/tabs/etc. are normalized to spaces so
   * platform differences do not create artificial
   * character mismatches.
   */
  if (config.whitespaceSensitive === false) {
    value = value.replace(/\s+/gu, " ").trim();
  } else {
    value = value.replace(/\s+/gu, " ");
  }

  if (!config.countWhitespace) {
    value = value.replace(/\s/gu, "");
  }

  return value;
}

/**
 * Convert text into user-perceived Unicode characters.
 *
 * Intl.Segmenter with grapheme granularity is preferred
 * because Indic scripts and combining marks can represent
 * a visible character using multiple Unicode code points.
 *
 * Array.from() is the fallback and is still safer than
 * UTF-16 indexing because it does not split surrogate pairs.
 */
function characters(text) {
  const value = String(text ?? "");

  if (graphemeSegmenter) {
    return Array.from(
      graphemeSegmenter.segment(value),
      ({ segment }) => segment,
    );
  }

  return Array.from(value);
}

/**
 * Compare character sequences using edit-distance alignment.
 *
 * Operations:
 *   0 = MATCH
 *   1 = SUBSTITUTE
 *   2 = DELETE / MISSING
 *   3 = INSERT / EXTRA
 *
 * Error details:
 *
 * incorrect:
 *   {
 *     index,
 *     expected,
 *     typed
 *   }
 *
 * missing:
 *   {
 *     index,
 *     character
 *   }
 *
 * extra:
 *   {
 *     index,
 *     character
 *   }
 *
 * The index is 1-based for frontend/user display.
 */
function compareCharacters(expected, typed) {
  const expectedCharacters = characters(expected);
  const typedCharacters = characters(typed);

  const expectedCount = expectedCharacters.length;

  const typedCount = typedCharacters.length;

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

  /*
   * Two-row dynamic programming.
   */
  let previous = new Array(typedCount + 1);

  let current = new Array(typedCount + 1);

  /*
   * Operations are stored for deterministic
   * backtracking.
   *
   * 0 = MATCH
   * 1 = SUBSTITUTE
   * 2 = MISSING
   * 3 = EXTRA
   */
  const operations = Array.from(
    {
      length: expectedCount + 1,
    },
    () => new Uint8Array(typedCount + 1),
  );

  /*
   * Empty expected text -> typed text.
   *
   * Every typed character is EXTRA.
   */
  for (let j = 0; j <= typedCount; j += 1) {
    previous[j] = j;

    if (j > 0) {
      operations[0][j] = 3;
    }
  }

  /*
   * Build DP matrix.
   */
  for (let i = 1; i <= expectedCount; i += 1) {
    current[0] = i;

    /*
     * Expected character -> empty typed text
     * means MISSING.
     */
    operations[i][0] = 2;

    for (let j = 1; j <= typedCount; j += 1) {
      const expectedChar = expectedCharacters[i - 1];

      const typedChar = typedCharacters[j - 1];

      const substitutionCost = expectedChar === typedChar ? 0 : 1;

      const substituteCost = previous[j - 1] + substitutionCost;

      const deleteCost = previous[j] + 1;

      const insertCost = current[j - 1] + 1;

      const minimum = Math.min(substituteCost, deleteCost, insertCost);

      current[j] = minimum;

      /*
       * Deterministic priority:
       *
       * MATCH
       * SUBSTITUTE
       * DELETE / MISSING
       * INSERT / EXTRA
       */
      if (expectedChar === typedChar && minimum === substituteCost) {
        operations[i][j] = 0;
      } else if (minimum === substituteCost) {
        operations[i][j] = 1;
      } else if (minimum === deleteCost) {
        operations[i][j] = 2;
      } else {
        operations[i][j] = 3;
      }
    }

    /*
     * Swap rows instead of allocating another row.
     */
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

  /*
   * Backtrack from the final cell.
   */
  while (i > 0 || j > 0) {
    const operation = operations[i][j];

    /*
     * MATCH
     */
    if (operation === 0) {
      correctCharacters += 1;

      i -= 1;
      j -= 1;

      continue;
    }

    /*
     * SUBSTITUTE
     */
    if (operation === 1) {
      incorrectCharacters += 1;

      incorrectErrors.push({
        index: i,
        expected: expectedCharacters[i - 1],
        typed: typedCharacters[j - 1],
      });

      i -= 1;
      j -= 1;

      continue;
    }

    /*
     * DELETE / MISSING
     */
    if (operation === 2) {
      missingCharacters += 1;

      missingErrors.push({
        index: i,
        character: expectedCharacters[i - 1],
      });

      i -= 1;

      continue;
    }

    /*
     * INSERT / EXTRA
     */
    if (operation === 3) {
      extraCharacters += 1;

      extraErrors.push({
        index: j,
        character: typedCharacters[j - 1],
      });

      j -= 1;

      continue;
    }

    /*
     * Defensive fallback.
     */
    if (i > 0 && j > 0) {
      incorrectCharacters += 1;

      incorrectErrors.push({
        index: i,
        expected: expectedCharacters[i - 1],
        typed: typedCharacters[j - 1],
      });

      i -= 1;
      j -= 1;
    } else if (i > 0) {
      missingCharacters += 1;

      missingErrors.push({
        index: i,
        character: expectedCharacters[i - 1],
      });

      i -= 1;
    } else {
      extraCharacters += 1;

      extraErrors.push({
        index: j,
        character: typedCharacters[j - 1],
      });

      j -= 1;
    }
  }

  /*
   * Backtracking occurs from the end.
   * Return errors in natural reading order.
   */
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

  /*
   * Protect the engine from returning
   * mathematically inconsistent counts.
   */
  if (!validateCharacterCounts(result)) {
    throw new Error(
      "CHARACTER core engine produced inconsistent character counts",
    );
  }

  return result;
}

/**
 * Validate character-count invariants.
 *
 * Expected characters:
 *
 *   correct + incorrect + missing
 *
 * Typed characters:
 *
 *   correct + incorrect + extra
 */
function validateCharacterCounts(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const integerFields = [
    "expectedCharacters",
    "typedCharacters",
    "correctCharacters",
    "incorrectCharacters",
    "missingCharacters",
    "extraCharacters",
  ];

  for (const field of integerFields) {
    if (!Number.isInteger(result[field]) || result[field] < 0) {
      return false;
    }
  }

  const expectedCount =
    result.correctCharacters +
    result.incorrectCharacters +
    result.missingCharacters;

  const typedCount =
    result.correctCharacters +
    result.incorrectCharacters +
    result.extraCharacters;

  return (
    expectedCount === result.expectedCharacters &&
    typedCount === result.typedCharacters
  );
}

/**
 * Safely normalize elapsed time.
 */
function normalizeElapsedSeconds(elapsedSeconds) {
  const value = Number(elapsedSeconds);

  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return value;
}

/**
 * Calculate one performance timeline interval.
 *
 * Each snapshot represents cumulative typed text
 * at a specific elapsed time.
 *
 * Example:
 *
 *   60 sec  -> typedText after minute 1
 *   120 sec -> typedText after minute 2
 *
 * The difference between snapshots produces
 * the speed for that interval.
 */
function calculateTimelinePoint({
  expectedText,
  previousSnapshot,
  currentSnapshot,
  options,
  minute,
}) {
  const previousElapsed = normalizeElapsedSeconds(
    previousSnapshot?.elapsedSeconds,
  );

  const currentElapsed = normalizeElapsedSeconds(
    currentSnapshot?.elapsedSeconds,
  );

  const intervalSeconds = currentElapsed - previousElapsed;

  if (intervalSeconds <= 0) {
    return null;
  }

  const previousTyped =
    typeof previousSnapshot?.typedText === "string"
      ? previousSnapshot.typedText
      : "";

  const currentTyped =
    typeof currentSnapshot?.typedText === "string"
      ? currentSnapshot.typedText
      : "";

  const previousNormalized = normalize(previousTyped, options);

  const currentNormalized = normalize(currentTyped, options);

  const previousResult = compareCharacters(expectedText, previousNormalized);

  const currentResult = compareCharacters(expectedText, currentNormalized);

  const intervalMinutes = intervalSeconds / 60;

  const typedCharactersDelta = Math.max(
    0,
    currentResult.typedCharacters - previousResult.typedCharacters,
  );

  const correctCharactersDelta = Math.max(
    0,
    currentResult.correctCharacters - previousResult.correctCharacters,
  );

  const incorrectCharactersDelta = Math.max(
    0,
    currentResult.incorrectCharacters - previousResult.incorrectCharacters,
  );

  const grossCpm =
    intervalMinutes > 0 ? typedCharactersDelta / intervalMinutes : 0;

  const correctCpm =
    intervalMinutes > 0 ? correctCharactersDelta / intervalMinutes : 0;

  let accuracy = 0;

  if (typedCharactersDelta > 0) {
    accuracy = (correctCharactersDelta / typedCharactersDelta) * 100;
  }

  return {
    minute,

    startSeconds: round(previousElapsed, 3),

    endSeconds: round(currentElapsed, 3),

    intervalSeconds: round(intervalSeconds, 3),

    typedCharacters: typedCharactersDelta,

    correctCharacters: correctCharactersDelta,

    incorrectCharacters: incorrectCharactersDelta,

    grossCpm: round(Math.max(0, grossCpm)),

    correctCpm: round(Math.max(0, correctCpm)),

    accuracy: round(clamp(accuracy, 0, 100)),
  };
}

function validatePerformanceTimelineInput(performanceTimeline) {
  if (performanceTimeline === null || performanceTimeline === undefined) {
    return true;
  }
  if (!Array.isArray(performanceTimeline)) return false;

  let previousElapsedSeconds = 0;
  for (const snapshot of performanceTimeline) {
    if (
      !snapshot ||
      typeof snapshot !== "object" ||
      typeof snapshot.typedText !== "string" ||
      !Number.isFinite(snapshot.elapsedSeconds) ||
      snapshot.elapsedSeconds <= previousElapsedSeconds
    ) {
      return false;
    }
    previousElapsedSeconds = snapshot.elapsedSeconds;
  }
  return true;
}

/**
 * Calculate optional performance timeline.
 *
 * Input:
 *
 * performanceTimeline: [
 *   {
 *     elapsedSeconds: 60,
 *     typedText: "..."
 *   },
 *   {
 *     elapsedSeconds: 120,
 *     typedText: "..."
 *   }
 * ]
 *
 * Output:
 *
 * [
 *   {
 *     minute: 1,
 *     grossCpm: 42,
 *     correctCpm: 40,
 *     accuracy: 95.23
 *   }
 * ]
 */
function calculatePerformanceTimeline({
  expectedText,
  performanceTimeline,
  options = {},
}) {
  if (!Array.isArray(performanceTimeline)) {
    return [];
  }

  if (performanceTimeline.length === 0) {
    return [];
  }

  const result = [];

  let previousSnapshot = {
    elapsedSeconds: 0,
    typedText: "",
  };

  let minute = 1;

  for (const currentSnapshot of performanceTimeline) {
    const point = calculateTimelinePoint({
      expectedText,
      previousSnapshot,
      currentSnapshot,
      options,
      minute,
    });

    if (point) {
      result.push(point);
      minute += 1;
    }

    previousSnapshot = currentSnapshot;
  }

  return result;
}

function summarizePerformanceTimeline(timeline) {
  const duration = timeline.reduce(
    (sum, point) => sum + point.intervalSeconds,
    0,
  );
  const typedCharacters = timeline.reduce(
    (sum, point) => sum + point.typedCharacters,
    0,
  );
  const correctCharacters = timeline.reduce(
    (sum, point) => sum + point.correctCharacters,
    0,
  );

  return {
    highestCpm: timeline.length
      ? Math.max(...timeline.map((point) => point.grossCpm))
      : null,
    averageCpm: duration
      ? round(
          timeline.reduce(
            (sum, point) => sum + point.grossCpm * point.intervalSeconds,
            0,
          ) / duration,
        )
      : null,
    averageAccuracy: typedCharacters
      ? round((correctCharacters / typedCharacters) * 100)
      : 0,
  };
}

/**
 * Calculate generic CHARACTER result.
 *
 * CPM = characters per minute.
 *
 * This function is completely
 * exam-agnostic.
 */
function calculateCharacterResult({
  expectedText,
  typedText,
  elapsedSeconds,
  options = {},
  performanceTimeline = null,
}) {
  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }

  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  if (
    options === null ||
    typeof options !== "object" ||
    Array.isArray(options)
  ) {
    throw new TypeError("options must be an object");
  }

  if (!validatePerformanceTimelineInput(performanceTimeline)) {
    throw new TypeError(
      "performanceTimeline must contain valid, increasing snapshots",
    );
  }

  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const normalizedExpected = normalize(expectedText, config);

  const normalizedTyped = normalize(typedText, config);

  const counts = compareCharacters(normalizedExpected, normalizedTyped);

  const validElapsedSeconds = normalizeElapsedSeconds(elapsedSeconds);

  const elapsedMinutes = validElapsedSeconds / 60;

  let accuracy = 0;

  if (counts.expectedCharacters > 0) {
    accuracy = (counts.correctCharacters / counts.expectedCharacters) * 100;

    accuracy = clamp(accuracy, 0, 100);
  }

  const grossCpm =
    elapsedMinutes > 0 ? counts.typedCharacters / elapsedMinutes : 0;

  const correctCpm =
    elapsedMinutes > 0 ? counts.correctCharacters / elapsedMinutes : 0;

  const result = {
    expectedCharacters: counts.expectedCharacters,

    typedCharacters: counts.typedCharacters,

    correctCharacters: counts.correctCharacters,

    incorrectCharacters: counts.incorrectCharacters,

    missingCharacters: counts.missingCharacters,

    extraCharacters: counts.extraCharacters,

    /*
     * Only error details are returned.
     *
     * Correct characters are NOT returned
     * individually.
     */
    errors: counts.errors,

    accuracy: round(clamp(accuracy, 0, 100)),

    grossCpm: round(Math.max(0, grossCpm)),

    correctCpm: round(Math.max(0, correctCpm)),

    elapsedSeconds: validElapsedSeconds,
  };

  /*
   * Optional minute-by-minute
   * performance data.
   */
  if (Array.isArray(performanceTimeline)) {
    result.performanceTimeline = calculatePerformanceTimeline({
      expectedText: normalizedExpected,

      performanceTimeline,

      options: config,
    });
    result.performanceSummary = summarizePerformanceTimeline(
      result.performanceTimeline,
    );
  }

  /*
   * Final validation.
   */
  if (!validateCharacterResult(result)) {
    throw new Error("CHARACTER core engine produced an invalid result");
  }

  return result;
}

/**
 * Validate complete CHARACTER result integrity.
 */
function validateCharacterResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const integerFields = [
    "expectedCharacters",
    "typedCharacters",
    "correctCharacters",
    "incorrectCharacters",
    "missingCharacters",
    "extraCharacters",
  ];

  for (const field of integerFields) {
    if (!Number.isInteger(result[field]) || result[field] < 0) {
      return false;
    }
  }

  const numericFields = [
    "accuracy",
    "grossCpm",
    "correctCpm",
    "elapsedSeconds",
  ];

  for (const field of numericFields) {
    if (!Number.isFinite(result[field]) || result[field] < 0) {
      return false;
    }
  }

  /*
   * Accuracy is always a percentage.
   */
  if (result.accuracy > 100) {
    return false;
  }

  /*
   * Character-count invariants.
   */
  const expectedCount =
    result.correctCharacters +
    result.incorrectCharacters +
    result.missingCharacters;

  const typedCount =
    result.correctCharacters +
    result.incorrectCharacters +
    result.extraCharacters;

  if (expectedCount !== result.expectedCharacters) {
    return false;
  }

  if (typedCount !== result.typedCharacters) {
    return false;
  }

  /*
   * Error arrays must exist.
   */
  if (
    !result.errors ||
    !Array.isArray(result.errors.incorrect) ||
    !Array.isArray(result.errors.missing) ||
    !Array.isArray(result.errors.extra)
  ) {
    return false;
  }

  /*
   * Error counts must match
   * error-array lengths.
   */
  if (result.errors.incorrect.length !== result.incorrectCharacters) {
    return false;
  }

  if (result.errors.missing.length !== result.missingCharacters) {
    return false;
  }

  if (result.errors.extra.length !== result.extraCharacters) {
    return false;
  }

  /*
   * Validate incorrect character errors.
   */
  for (const error of result.errors.incorrect) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.expected !== "string" ||
      typeof error.typed !== "string"
    ) {
      return false;
    }
  }

  /*
   * Validate missing character errors.
   */
  for (const error of result.errors.missing) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.character !== "string"
    ) {
      return false;
    }
  }

  /*
   * Validate extra character errors.
   */
  for (const error of result.errors.extra) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.character !== "string"
    ) {
      return false;
    }
  }

  /*
   * If elapsed time is zero,
   * CPM must also be zero.
   */
  if (
    result.elapsedSeconds === 0 &&
    (result.grossCpm !== 0 || result.correctCpm !== 0)
  ) {
    return false;
  }

  /*
   * Optional performance timeline.
   */
  if (result.performanceTimeline !== undefined) {
    if (!Array.isArray(result.performanceTimeline)) {
      return false;
    }

    for (let i = 0; i < result.performanceTimeline.length; i += 1) {
      const point = result.performanceTimeline[i];

      if (!Number.isInteger(point.minute) || point.minute < 1) {
        return false;
      }

      const timelineNumericFields = [
        "startSeconds",
        "endSeconds",
        "intervalSeconds",
        "typedCharacters",
        "correctCharacters",
        "incorrectCharacters",
        "grossCpm",
        "correctCpm",
        "accuracy",
      ];

      for (const field of timelineNumericFields) {
        if (!Number.isFinite(point[field]) || point[field] < 0) {
          return false;
        }
      }

      if (point.accuracy > 100) {
        return false;
      }

      if (point.endSeconds < point.startSeconds) {
        return false;
      }
    }
  }

  return true;
}

export {
  CORE_CHARACTER_ENGINE_VERSION,
  DEFAULT_OPTIONS,
  calculateCharacterResult,
  calculatePerformanceTimeline,
  validateCharacterResult,
  validateCharacterCounts,
  normalize,
  characters,
  compareCharacters,
};
