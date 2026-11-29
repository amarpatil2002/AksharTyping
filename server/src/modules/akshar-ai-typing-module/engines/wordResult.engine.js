"use strict";

/**
 * Akshar AI - Core Word Result Engine
 *
 * Responsible only for generic WORD-based typing metrics.
 *
 * NOT responsible for:
 *   - Exam-specific marks
 *   - Pass/fail
 *   - Minimum WPM
 *   - Exam qualification
 *   - Negative marking
 *   - Official exam formulas
 */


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
 * Normalize typing text.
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
 * Convert text into words.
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
 * Uses sequence alignment so an inserted word does not shift
 * every subsequent word into an incorrect result.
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
    };
  }

  const dp = Array.from({ length: expectedCount + 1 }, () =>
    new Array(typedCount + 1).fill(0),
  );

  for (let i = 0; i <= expectedCount; i++) {
    dp[i][0] = i;
  }

  for (let j = 0; j <= typedCount; j++) {
    dp[0][j] = j;
  }

  for (let i = 1; i <= expectedCount; i++) {
    for (let j = 1; j <= typedCount; j++) {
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

  while (i > 0 || j > 0) {
    // Exact match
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

    // Incorrect/substitution
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      incorrectWords += 1;
      i -= 1;
      j -= 1;
      continue;
    }

    // Missing expected word
    if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      missingWords += 1;
      i -= 1;
      continue;
    }

    // Extra typed word
    if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      extraWords += 1;
      j -= 1;
      continue;
    }

    // Defensive fallback
    if (i > 0 && j > 0) {
      incorrectWords += 1;
      i -= 1;
      j -= 1;
    } else if (i > 0) {
      missingWords += 1;
      i -= 1;
    } else {
      extraWords += 1;
      j -= 1;
    }
  }

  return {
    expectedWords: expectedCount,
    typedWords: typedCount,
    correctWords,
    incorrectWords,
    missingWords,
    extraWords,
  };
}

/**
 * Calculate generic WORD result.
 */
function calculateWordResult({
  expectedText,
  typedText,
  elapsedSeconds,
  options = {},
}) {
  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }

  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  const config = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const normalizedExpected = normalize(expectedText, config);

  const normalizedTyped = normalize(typedText, config);

  const counts = compareWords(normalizedExpected, normalizedTyped);

  const validElapsedSeconds =
    Number.isFinite(elapsedSeconds) && elapsedSeconds > 0 ? elapsedSeconds : 0;

  const elapsedMinutes = validElapsedSeconds / 60;

  let accuracy = 0;

  if (counts.expectedWords > 0) {
    accuracy = (counts.correctWords / counts.expectedWords) * 100;

    accuracy = clamp(accuracy, 0, 100);
  }

  const grossWpm = elapsedMinutes > 0 ? counts.typedWords / elapsedMinutes : 0;

  const correctWpm =
    elapsedMinutes > 0 ? counts.correctWords / elapsedMinutes : 0;

  return {
    expectedWords: counts.expectedWords,
    typedWords: counts.typedWords,
    correctWords: counts.correctWords,
    incorrectWords: counts.incorrectWords,
    missingWords: counts.missingWords,
    extraWords: counts.extraWords,

    accuracy: round(accuracy),

    grossWpm: round(Math.max(0, grossWpm)),

    correctWpm: round(Math.max(0, correctWpm)),

    elapsedSeconds: validElapsedSeconds,
  };
}

/**
 * Validate WORD result integrity.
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

  if (result.accuracy > 100) {
    return false;
  }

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

  return true;
}

export {
  calculateWordResult,
  validateWordResult,
  normalize,
  words,
  compareWords,
};
