"use strict";

/**
 * Akshar AI - Core Character Result Engine
 *
 * Responsible only for generic CHARACTER-based typing metrics.
 *
 * NOT responsible for:
 *   - Exam-specific marks
 *   - Pass/fail
 *   - Minimum CPM/WPM
 *   - Exam qualification
 *   - Negative marking
 *   - Official exam formulas
 */

const graphemeSegmenter =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

const DEFAULT_OPTIONS = Object.freeze({
  caseSensitive: false,
  punctuationSensitive: true,
  whitespaceSensitive: true,
  locale: undefined,

  /**
   * When false, whitespace is removed before character comparison.
   * When true, spaces/newlines normalized to spaces are counted.
   *
   * The exam policy should decide this.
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
   * For character exams we preserve whitespace when
   * countWhitespace=true.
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
 * Convert string into Unicode code points.
 *
 * Array.from() uses the string iterator and therefore
 * avoids splitting supplementary Unicode characters
 * into UTF-16 surrogate halves.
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
 *   MATCH
 *   SUBSTITUTE
 *   DELETE
 *   INSERT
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
    };
  }

  /*
   * Two-row DP keeps memory lower than storing
   * the entire matrix.
   *
   * For backtracking we store the chosen operation
   * for each cell.
   */
  const previous = new Array(typedCount + 1);
  const current = new Array(typedCount + 1);

  const operations = Array.from(
    { length: expectedCount + 1 },
    () => new Uint8Array(typedCount + 1),
  );

  for (let j = 0; j <= typedCount; j++) {
    previous[j] = j;

    if (j > 0) {
      operations[0][j] = 3; // INSERT
    }
  }

  for (let i = 1; i <= expectedCount; i++) {
    current[0] = i;
    operations[i][0] = 2; // DELETE

    for (let j = 1; j <= typedCount; j++) {
      const expectedChar = expectedCharacters[i - 1];

      const typedChar = typedCharacters[j - 1];

      const substitutionCost = expectedChar === typedChar ? 0 : 1;

      const substituteCost = previous[j - 1] + substitutionCost;

      const deleteCost = previous[j] + 1;

      const insertCost = current[j - 1] + 1;

      const minimum = Math.min(substituteCost, deleteCost, insertCost);

      current[j] = minimum;

      /*
       * Prefer:
       *   MATCH
       *   SUBSTITUTE
       *   DELETE
       *   INSERT
       *
       * This gives deterministic results.
       */
      if (expectedChar === typedChar && minimum === substituteCost) {
        operations[i][j] = 0; // MATCH
      } else if (minimum === substituteCost) {
        operations[i][j] = 1; // SUBSTITUTE
      } else if (minimum === deleteCost) {
        operations[i][j] = 2; // DELETE
      } else {
        operations[i][j] = 3; // INSERT
      }
    }

    for (let j = 0; j <= typedCount; j++) {
      previous[j] = current[j];
    }
  }

  let i = expectedCount;
  let j = typedCount;

  let correctCharacters = 0;
  let incorrectCharacters = 0;
  let missingCharacters = 0;
  let extraCharacters = 0;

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
      i -= 1;
      j -= 1;
      continue;
    }

    if (operation === 2) {
      missingCharacters += 1;
      i -= 1;
      continue;
    }

    if (operation === 3) {
      extraCharacters += 1;
      j -= 1;
      continue;
    }

    /*
     * Defensive fallback.
     */
    if (i > 0 && j > 0) {
      incorrectCharacters += 1;
      i -= 1;
      j -= 1;
    } else if (i > 0) {
      missingCharacters += 1;
      i -= 1;
    } else {
      extraCharacters += 1;
      j -= 1;
    }
  }

  return {
    expectedCharacters: expectedCount,
    typedCharacters: typedCount,
    correctCharacters,
    incorrectCharacters,
    missingCharacters,
    extraCharacters,
  };
}

/**
 * Calculate generic CHARACTER result.
 *
 * CPM = characters per minute.
 */
function calculateCharacterResult({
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

  const counts = compareCharacters(normalizedExpected, normalizedTyped);

  const validElapsedSeconds =
    Number.isFinite(elapsedSeconds) && elapsedSeconds > 0 ? elapsedSeconds : 0;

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

  return {
    expectedCharacters: counts.expectedCharacters,

    typedCharacters: counts.typedCharacters,

    correctCharacters: counts.correctCharacters,

    incorrectCharacters: counts.incorrectCharacters,

    missingCharacters: counts.missingCharacters,

    extraCharacters: counts.extraCharacters,

    accuracy: round(accuracy),

    grossCpm: round(Math.max(0, grossCpm)),

    correctCpm: round(Math.max(0, correctCpm)),

    elapsedSeconds: validElapsedSeconds,
  };
}

/**
 * Validate CHARACTER result integrity.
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

  if (result.accuracy > 100) {
    return false;
  }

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

  return true;
}

export {
  calculateCharacterResult,
  validateCharacterResult,
  normalize,
  characters,
  compareCharacters,
};
