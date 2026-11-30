"use strict";

/**
 * Akshar AI - Core Word Result Engine
 *
 * Responsible only for generic WORD-based typing metrics.
 *
 * Responsible for:
 *   - Expected word count
 *   - Typed word count
 *   - Correct word count
 *   - Incorrect word count
 *   - Missing word count
 *   - Extra word count
 *   - Error details with indexes
 *   - Accuracy
 *   - Gross WPM
 *   - Correct WPM
 *   - Elapsed time
 *   - Optional performance timeline
 *
 * NOT responsible for:
 *   - Exam-specific marks
 *   - Pass/fail
 *   - Minimum WPM
 *   - Exam qualification
 *   - Negative marking
 *   - Official exam formulas
 *   - Exam-specific scoring
 */

const CORE_WORD_ENGINE_VERSION = "1.3.0";

const DEFAULT_OPTIONS = Object.freeze({
  caseSensitive: false,
  punctuationSensitive: true,
  whitespaceSensitive: false,
  locale: undefined,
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
 * Normalize typing text before comparison.
 *
 * Rules:
 * - Unicode NFC normalization
 * - Optional case normalization
 * - Optional punctuation/symbol normalization
 * - Optional whitespace normalization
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

  if (!config.whitespaceSensitive) {
    value = value.replace(/\s+/gu, " ").trim();
  }

  return value;
}

/**
 * Convert normalized text into words.
 */
function words(text) {
  if (!text) {
    return [];
  }

  return text.split(/\s+/u).filter(Boolean);
}

/**
 * Compare expected and typed word sequences.
 *
 * Uses Levenshtein-style sequence alignment.
 *
 * Result invariants:
 *
 * expectedWords =
 *   correctWords + incorrectWords + missingWords
 *
 * typedWords =
 *   correctWords + incorrectWords + extraWords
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
 *     word
 *   }
 *
 * extra:
 *   {
 *     index,
 *     word
 *   }
 */
function compareWords(expected, typed) {
  const expectedWords = words(expected);
  const typedWords = words(typed);

  const expectedCount = expectedWords.length;
  const typedCount = typedWords.length;

  if (expectedCount === 0 && typedCount === 0) {
    return {
      expectedWords: 0,
      typedWords: 0,
      correctWords: 0,
      incorrectWords: 0,
      missingWords: 0,
      extraWords: 0,

      errors: {
        incorrect: [],
        missing: [],
        extra: [],
      },
    };
  }

  /*
   * dp[i][j] = minimum edit distance required to transform
   * the first i expected words into the first j typed words.
   */
  const dp = Array.from({ length: expectedCount + 1 }, () =>
    new Array(typedCount + 1).fill(0),
  );

  /*
   * Base case:
   * expected words -> empty typed input
   */
  for (let i = 0; i <= expectedCount; i += 1) {
    dp[i][0] = i;
  }

  /*
   * Base case:
   * empty expected input -> typed words
   */
  for (let j = 0; j <= typedCount; j += 1) {
    dp[0][j] = j;
  }

  /*
   * Build dynamic-programming matrix.
   */
  for (let i = 1; i <= expectedCount; i += 1) {
    for (let j = 1; j <= typedCount; j += 1) {
      const expectedWord = expectedWords[i - 1];
      const typedWord = typedWords[j - 1];

      const substitutionCost = expectedWord === typedWord ? 0 : 1;

      const deleteCost = dp[i - 1][j] + 1;

      const insertCost = dp[i][j - 1] + 1;

      const substituteCost = dp[i - 1][j - 1] + substitutionCost;

      dp[i][j] = Math.min(deleteCost, insertCost, substituteCost);
    }
  }

  let i = expectedCount;
  let j = typedCount;

  let correctWords = 0;
  let incorrectWords = 0;
  let missingWords = 0;
  let extraWords = 0;

  const incorrectErrors = [];
  const missingErrors = [];
  const extraErrors = [];

  /*
   * Backtrack through the matrix.
   */
  while (i > 0 || j > 0) {
    /*
     * Exact match.
     */
    if (
      i > 0 &&
      j > 0 &&
      expectedWords[i - 1] === typedWords[j - 1] &&
      dp[i][j] === dp[i - 1][j - 1]
    ) {
      correctWords += 1;

      i -= 1;
      j -= 1;

      continue;
    }

    /*
     * Incorrect/substitution.
     */
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      incorrectWords += 1;

      incorrectErrors.push({
        index: i,
        expected: expectedWords[i - 1],
        typed: typedWords[j - 1],
      });

      i -= 1;
      j -= 1;

      continue;
    }

    /*
     * Missing expected word.
     */
    if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      missingWords += 1;

      missingErrors.push({
        index: i,
        word: expectedWords[i - 1],
      });

      i -= 1;

      continue;
    }

    /*
     * Extra typed word.
     */
    if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      extraWords += 1;

      extraErrors.push({
        index: j,
        word: typedWords[j - 1],
      });

      j -= 1;

      continue;
    }

    /*
     * Defensive fallback.
     */
    if (i > 0 && j > 0) {
      incorrectWords += 1;

      incorrectErrors.push({
        index: i,
        expected: expectedWords[i - 1],
        typed: typedWords[j - 1],
      });

      i -= 1;
      j -= 1;
    } else if (i > 0) {
      missingWords += 1;

      missingErrors.push({
        index: i,
        word: expectedWords[i - 1],
      });

      i -= 1;
    } else {
      extraWords += 1;

      extraErrors.push({
        index: j,
        word: typedWords[j - 1],
      });

      j -= 1;
    }
  }

  /*
   * Backtracking happens from the end of the text,
   * therefore reverse the error arrays so indexes
   * are returned in natural reading order.
   */
  incorrectErrors.reverse();
  missingErrors.reverse();
  extraErrors.reverse();

  const result = {
    expectedWords: expectedCount,
    typedWords: typedCount,
    correctWords,
    incorrectWords,
    missingWords,
    extraWords,

    errors: {
      incorrect: incorrectErrors,
      missing: missingErrors,
      extra: extraErrors,
    },
  };

  /*
   * Internal invariant check.
   */
  if (!validateWordCounts(result)) {
    throw new Error("WORD core engine produced inconsistent word counts");
  }

  return result;
}

/**
 * Validate word-count invariants.
 */
function validateWordCounts(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const integerFields = [
    "expectedWords",
    "typedWords",
    "correctWords",
    "incorrectWords",
    "missingWords",
    "extraWords",
  ];

  for (const field of integerFields) {
    if (!Number.isInteger(result[field]) || result[field] < 0) {
      return false;
    }
  }

  const expectedCount =
    result.correctWords + result.incorrectWords + result.missingWords;

  const typedCount =
    result.correctWords + result.incorrectWords + result.extraWords;

  return (
    expectedCount === result.expectedWords && typedCount === result.typedWords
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
 * Calculate one minute/interval performance point.
 *
 * The snapshots must contain cumulative typed text:
 *
 * [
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
 * The engine calculates the difference between
 * consecutive snapshots.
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

  const previousResult = compareWords(expectedText, previousNormalized);

  const currentResult = compareWords(expectedText, currentNormalized);

  const intervalMinutes = intervalSeconds / 60;

  const typedWordsDelta = Math.max(
    0,
    currentResult.typedWords - previousResult.typedWords,
  );

  const correctWordsDelta = Math.max(
    0,
    currentResult.correctWords - previousResult.correctWords,
  );

  const incorrectWordsDelta = Math.max(
    0,
    currentResult.incorrectWords - previousResult.incorrectWords,
  );

  const grossWpm = intervalMinutes > 0 ? typedWordsDelta / intervalMinutes : 0;

  const correctWpm =
    intervalMinutes > 0 ? correctWordsDelta / intervalMinutes : 0;

  let accuracy = 0;

  if (typedWordsDelta > 0) {
    accuracy = (correctWordsDelta / typedWordsDelta) * 100;
  }

  return {
    minute,
    startSeconds: round(previousElapsed, 3),
    endSeconds: round(currentElapsed, 3),
    intervalSeconds: round(intervalSeconds, 3),

    typedWords: typedWordsDelta,
    correctWords: correctWordsDelta,
    incorrectWords: incorrectWordsDelta,

    grossWpm: round(Math.max(0, grossWpm)),
    correctWpm: round(Math.max(0, correctWpm)),
    accuracy: round(clamp(accuracy, 0, 100)),
  };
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
 *     grossWpm: 32.4,
 *     correctWpm: 30.8,
 *     accuracy: 95.1
 *   }
 * ]
 *
 * This is optional so existing application flow
 * remains compatible.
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

  const sortedSnapshots = performanceTimeline
    .map((snapshot) => ({
      elapsedSeconds: Number(snapshot?.elapsedSeconds),
      typedText:
        typeof snapshot?.typedText === "string" ? snapshot.typedText : "",
    }))
    .filter(
      (snapshot) =>
        Number.isFinite(snapshot.elapsedSeconds) && snapshot.elapsedSeconds > 0,
    )
    .sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);

  const result = [];

  let previousSnapshot = {
    elapsedSeconds: 0,
    typedText: "",
  };

  let minute = 1;

  for (const currentSnapshot of sortedSnapshots) {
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

/**
 * Calculate generic WORD result.
 *
 * This function is exam-agnostic.
 */
function calculateWordResult({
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

  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const normalizedExpected = normalize(expectedText, config);

  const normalizedTyped = normalize(typedText, config);

  const counts = compareWords(normalizedExpected, normalizedTyped);

  const validElapsedSeconds = normalizeElapsedSeconds(elapsedSeconds);

  const elapsedMinutes = validElapsedSeconds / 60;

  let accuracy = 0;

  if (counts.expectedWords > 0) {
    accuracy = (counts.correctWords / counts.expectedWords) * 100;

    accuracy = clamp(accuracy, 0, 100);
  }

  const grossWpm = elapsedMinutes > 0 ? counts.typedWords / elapsedMinutes : 0;

  const correctWpm =
    elapsedMinutes > 0 ? counts.correctWords / elapsedMinutes : 0;

  const result = {
    expectedWords: counts.expectedWords,

    typedWords: counts.typedWords,

    correctWords: counts.correctWords,

    incorrectWords: counts.incorrectWords,

    missingWords: counts.missingWords,

    extraWords: counts.extraWords,

    /*
     * Only error information is returned.
     * Correct words are NOT returned individually.
     */
    errors: counts.errors,

    accuracy: round(clamp(accuracy, 0, 100)),

    grossWpm: round(Math.max(0, grossWpm)),

    correctWpm: round(Math.max(0, correctWpm)),

    elapsedSeconds: validElapsedSeconds,
  };

  /*
   * Optional timeline.
   *
   * Existing callers that do not provide
   * performanceTimeline receive no timeline.
   */
  if (Array.isArray(performanceTimeline)) {
    result.performanceTimeline = calculatePerformanceTimeline({
      expectedText: normalizedExpected,
      performanceTimeline,
      options: config,
    });
  }

  /*
   * Final integrity validation.
   */
  if (!validateWordResult(result)) {
    throw new Error("WORD core engine produced an invalid result");
  }

  return result;
}

/**
 * Validate complete WORD result integrity.
 */
function validateWordResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  const integerFields = [
    "expectedWords",
    "typedWords",
    "correctWords",
    "incorrectWords",
    "missingWords",
    "extraWords",
  ];

  for (const field of integerFields) {
    if (!Number.isInteger(result[field]) || result[field] < 0) {
      return false;
    }
  }

  const numericFields = [
    "accuracy",
    "grossWpm",
    "correctWpm",
    "elapsedSeconds",
  ];

  for (const field of numericFields) {
    if (!Number.isFinite(result[field]) || result[field] < 0) {
      return false;
    }
  }

  /*
   * Accuracy must always be a percentage.
   */
  if (result.accuracy > 100) {
    return false;
  }

  /*
   * Core speed values can never be negative.
   */
  if (result.grossWpm < 0 || result.correctWpm < 0) {
    return false;
  }

  /*
   * Count invariants.
   */
  const expectedCount =
    result.correctWords + result.incorrectWords + result.missingWords;

  const typedCount =
    result.correctWords + result.incorrectWords + result.extraWords;

  if (expectedCount !== result.expectedWords) {
    return false;
  }

  if (typedCount !== result.typedWords) {
    return false;
  }

  /*
   * Error arrays must exist and contain
   * only the allowed error structures.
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
   * Error counts must match error arrays.
   */
  if (result.errors.incorrect.length !== result.incorrectWords) {
    return false;
  }

  if (result.errors.missing.length !== result.missingWords) {
    return false;
  }

  if (result.errors.extra.length !== result.extraWords) {
    return false;
  }

  /*
   * Validate incorrect errors.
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
   * Validate missing errors.
   */
  for (const error of result.errors.missing) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.word !== "string"
    ) {
      return false;
    }
  }

  /*
   * Validate extra errors.
   */
  for (const error of result.errors.extra) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.word !== "string"
    ) {
      return false;
    }
  }

  /*
   * If no elapsed time exists,
   * speed must be zero.
   */
  if (
    result.elapsedSeconds === 0 &&
    (result.grossWpm !== 0 || result.correctWpm !== 0)
  ) {
    return false;
  }

  /*
   * Optional performance timeline validation.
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
        "typedWords",
        "correctWords",
        "incorrectWords",
        "grossWpm",
        "correctWpm",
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
  CORE_WORD_ENGINE_VERSION,
  DEFAULT_OPTIONS,
  calculateWordResult,
  calculatePerformanceTimeline,
  validateWordResult,
  validateWordCounts,
  normalize,
  words,
  compareWords,
};
