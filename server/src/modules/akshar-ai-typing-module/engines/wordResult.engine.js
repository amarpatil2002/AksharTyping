/**
 * Akshar AI - Core Word Result Engine
 *
 * Exam-independent WORD typing metrics and raw comparison evidence.
 *
 * Responsible for:
 * - Expected, typed, correct, incorrect, missing and extra word counts
 * - Word-level sequence alignment
 * - Character-level comparison evidence inside substituted words
 * - Word positions and text offsets
 * - Accuracy, gross WPM, correct WPM and elapsed time
 * - Optional performance timeline
 *
 * NOT responsible for:
 * - Full/half mistake classification
 * - Exam-specific punctuation/capitalisation/spacing penalties
 * - Marks, negative marking, pass/fail or qualification
 * - Official exam formulas
 */

const CORE_WORD_ENGINE_VERSION = "1.4.0";

const DEFAULT_OPTIONS = Object.freeze({
  caseSensitive: false,
  punctuationSensitive: true,
  whitespaceSensitive: false,
  locale: undefined,
});

const CHARACTER_ERROR_TYPES = Object.freeze({
  SUBSTITUTION: "substitution",
  MISSING: "missing",
  EXTRA: "extra",
});

/**
 * Safely round a finite number.
 */
function round(value, places = 2) {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** places;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;

  return Number.isFinite(rounded) ? rounded : 0;
}

/**
 * Clamp a number to a range.
 */
function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Normalize typing text before comparison.
 */
function normalize(text, options = {}) {
  const config = { ...DEFAULT_OPTIONS, ...options };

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
 * Tokenize normalized text while retaining word positions.
 *
 * Word indexes: 1-based.
 * Text offsets: 0-based UTF-16 offsets.
 */
function tokenizeWords(text) {
  if (typeof text !== "string" || text.length === 0) {
    return [];
  }

  const tokens = [];
  const pattern = /\S+/gu;

  let match;

  while ((match = pattern.exec(text)) !== null) {
    tokens.push({
      word: match[0],
      index: tokens.length + 1,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return tokens;
}

/**
 * Convert text into words.
 * Kept for compatibility with existing callers.
 */
function words(text) {
  return tokenizeWords(text).map((token) => token.word);
}

/**
 * Compare characters inside one incorrect word.
 *
 * This produces raw comparison evidence only.
 * It does NOT decide full mistakes or half mistakes.
 */
function compareWordCharacters(expectedWord, typedWord) {
  const expectedChars = Array.from(String(expectedWord ?? ""));
  const typedChars = Array.from(String(typedWord ?? ""));

  const expectedCount = expectedChars.length;
  const typedCount = typedChars.length;

  const dp = Array.from({ length: expectedCount + 1 }, () =>
    new Array(typedCount + 1).fill(0),
  );

  for (let i = 0; i <= expectedCount; i += 1) {
    dp[i][0] = i;
  }

  for (let j = 0; j <= typedCount; j += 1) {
    dp[0][j] = j;
  }

  for (let i = 1; i <= expectedCount; i += 1) {
    for (let j = 1; j <= typedCount; j += 1) {
      const cost = expectedChars[i - 1] === typedChars[j - 1] ? 0 : 1;

      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }

  let i = expectedCount;
  let j = typedCount;

  let matchedCharacters = 0;
  let substitutionCount = 0;
  let missingCharacterCount = 0;
  let extraCharacterCount = 0;

  const errors = [];

  while (i > 0 || j > 0) {
    // Exact character match.
    if (
      i > 0 &&
      j > 0 &&
      expectedChars[i - 1] === typedChars[j - 1] &&
      dp[i][j] === dp[i - 1][j - 1]
    ) {
      matchedCharacters += 1;

      i -= 1;
      j -= 1;

      continue;
    }

    // Character substitution.
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      substitutionCount += 1;

      errors.push({
        type: CHARACTER_ERROR_TYPES.SUBSTITUTION,
        expected: expectedChars[i - 1],
        typed: typedChars[j - 1],
        expectedIndex: i,
        typedIndex: j,
      });

      i -= 1;
      j -= 1;

      continue;
    }

    // Missing expected character.
    if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      missingCharacterCount += 1;

      errors.push({
        type: CHARACTER_ERROR_TYPES.MISSING,
        expected: expectedChars[i - 1],
        typed: null,
        expectedIndex: i,
        typedIndex: null,
      });

      i -= 1;

      continue;
    }

    // Extra typed character.
    if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      extraCharacterCount += 1;

      errors.push({
        type: CHARACTER_ERROR_TYPES.EXTRA,
        expected: null,
        typed: typedChars[j - 1],
        expectedIndex: null,
        typedIndex: j,
      });

      j -= 1;

      continue;
    }

    // Defensive fallback.
    if (i > 0 && j > 0) {
      substitutionCount += 1;

      errors.push({
        type: CHARACTER_ERROR_TYPES.SUBSTITUTION,
        expected: expectedChars[i - 1],
        typed: typedChars[j - 1],
        expectedIndex: i,
        typedIndex: j,
      });

      i -= 1;
      j -= 1;
    } else if (i > 0) {
      missingCharacterCount += 1;

      errors.push({
        type: CHARACTER_ERROR_TYPES.MISSING,
        expected: expectedChars[i - 1],
        typed: null,
        expectedIndex: i,
        typedIndex: null,
      });

      i -= 1;
    } else {
      extraCharacterCount += 1;

      errors.push({
        type: CHARACTER_ERROR_TYPES.EXTRA,
        expected: null,
        typed: typedChars[j - 1],
        expectedIndex: null,
        typedIndex: j,
      });

      j -= 1;
    }
  }

  errors.reverse();

  return {
    expectedCharacters: expectedCount,
    typedCharacters: typedCount,
    matchedCharacters,
    substitutionCount,
    missingCharacterCount,
    extraCharacterCount,

    editDistance:
      substitutionCount + missingCharacterCount + extraCharacterCount,

    errors,
  };
}

/**
 * Compare expected and typed word sequences.
 *
 * Invariants:
 *
 * expectedWords =
 *   correctWords + incorrectWords + missingWords
 *
 * typedWords =
 *   correctWords + incorrectWords + extraWords
 */
function compareWords(expected, typed) {
  const expectedTokens = tokenizeWords(String(expected ?? ""));
  const typedTokens = tokenizeWords(String(typed ?? ""));

  const expectedCount = expectedTokens.length;
  const typedCount = typedTokens.length;

  const characterMetrics = {
    comparedWords: 0,
    expectedCharacters: 0,
    typedCharacters: 0,
    matchedCharacters: 0,
    substitutionCount: 0,
    missingCharacterCount: 0,
    extraCharacterCount: 0,
    editDistance: 0,
  };

  if (expectedCount === 0 && typedCount === 0) {
    return {
      expectedWords: 0,
      typedWords: 0,
      correctWords: 0,
      incorrectWords: 0,
      missingWords: 0,
      extraWords: 0,
      characterMetrics,
      errors: {
        incorrect: [],
        missing: [],
        extra: [],
      },
    };
  }

  const dp = Array.from({ length: expectedCount + 1 }, () =>
    new Array(typedCount + 1).fill(0),
  );

  for (let i = 0; i <= expectedCount; i += 1) {
    dp[i][0] = i;
  }

  for (let j = 0; j <= typedCount; j += 1) {
    dp[0][j] = j;
  }

  // Build word-level Levenshtein matrix.
  for (let i = 1; i <= expectedCount; i += 1) {
    for (let j = 1; j <= typedCount; j += 1) {
      const expectedWord = expectedTokens[i - 1].word;
      const typedWord = typedTokens[j - 1].word;

      const substitutionCost = expectedWord === typedWord ? 0 : 1;

      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + substitutionCost,
      );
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

  function addCharacterMetrics(comparison) {
    characterMetrics.comparedWords += 1;
    characterMetrics.expectedCharacters += comparison.expectedCharacters;
    characterMetrics.typedCharacters += comparison.typedCharacters;
    characterMetrics.matchedCharacters += comparison.matchedCharacters;
    characterMetrics.substitutionCount += comparison.substitutionCount;
    characterMetrics.missingCharacterCount += comparison.missingCharacterCount;
    characterMetrics.extraCharacterCount += comparison.extraCharacterCount;
    characterMetrics.editDistance += comparison.editDistance;
  }

  while (i > 0 || j > 0) {
    const expectedToken = i > 0 ? expectedTokens[i - 1] : null;

    const typedToken = j > 0 ? typedTokens[j - 1] : null;

    // Exact word match.
    if (
      i > 0 &&
      j > 0 &&
      expectedToken.word === typedToken.word &&
      dp[i][j] === dp[i - 1][j - 1]
    ) {
      correctWords += 1;

      i -= 1;
      j -= 1;

      continue;
    }

    // Incorrect word / substitution.
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      const characterComparison = compareWordCharacters(
        expectedToken.word,
        typedToken.word,
      );

      incorrectWords += 1;

      incorrectErrors.push({
        index: expectedToken.index,
        typedIndex: typedToken.index,

        expected: expectedToken.word,
        typed: typedToken.word,

        expectedPosition: {
          start: expectedToken.start,
          end: expectedToken.end,
        },

        typedPosition: {
          start: typedToken.start,
          end: typedToken.end,
        },

        characterComparison,
      });

      addCharacterMetrics(characterComparison);

      i -= 1;
      j -= 1;

      continue;
    }

    // Missing expected word.
    if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      missingWords += 1;

      missingErrors.push({
        index: expectedToken.index,
        word: expectedToken.word,

        expectedPosition: {
          start: expectedToken.start,
          end: expectedToken.end,
        },
      });

      i -= 1;

      continue;
    }

    // Extra typed word.
    if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      extraWords += 1;

      extraErrors.push({
        index: typedToken.index,
        word: typedToken.word,

        typedPosition: {
          start: typedToken.start,
          end: typedToken.end,
        },
      });

      j -= 1;

      continue;
    }

    // Defensive fallback.
    if (i > 0 && j > 0) {
      const characterComparison = compareWordCharacters(
        expectedToken.word,
        typedToken.word,
      );

      incorrectWords += 1;

      incorrectErrors.push({
        index: expectedToken.index,
        typedIndex: typedToken.index,
        expected: expectedToken.word,
        typed: typedToken.word,

        expectedPosition: {
          start: expectedToken.start,
          end: expectedToken.end,
        },

        typedPosition: {
          start: typedToken.start,
          end: typedToken.end,
        },

        characterComparison,
      });

      addCharacterMetrics(characterComparison);

      i -= 1;
      j -= 1;
    } else if (i > 0) {
      missingWords += 1;

      missingErrors.push({
        index: expectedToken.index,
        word: expectedToken.word,

        expectedPosition: {
          start: expectedToken.start,
          end: expectedToken.end,
        },
      });

      i -= 1;
    } else {
      extraWords += 1;

      extraErrors.push({
        index: typedToken.index,
        word: typedToken.word,

        typedPosition: {
          start: typedToken.start,
          end: typedToken.end,
        },
      });

      j -= 1;
    }
  }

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

    characterMetrics,

    errors: {
      incorrect: incorrectErrors,
      missing: missingErrors,
      extra: extraErrors,
    },
  };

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
 * Calculate one performance interval from cumulative snapshots.
 *
 * Snapshots:
 * [
 *   { elapsedSeconds: 60, typedText: "..." },
 *   { elapsedSeconds: 120, typedText: "..." }
 * ]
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

  const previousResult = compareWords(
    normalize(expectedText, options),
    normalize(previousTyped, options),
  );

  const currentResult = compareWords(
    normalize(expectedText, options),
    normalize(currentTyped, options),
  );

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

  const accuracy =
    typedWordsDelta > 0 ? (correctWordsDelta / typedWordsDelta) * 100 : 0;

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
 */
function calculatePerformanceTimeline({
  expectedText,
  performanceTimeline,
  options = {},
}) {
  if (!Array.isArray(performanceTimeline) || performanceTimeline.length === 0) {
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
  const typedWords = timeline.reduce((sum, point) => sum + point.typedWords, 0);
  const correctWords = timeline.reduce(
    (sum, point) => sum + point.correctWords,
    0,
  );

  return {
    highestWpm: timeline.length
      ? Math.max(...timeline.map((point) => point.grossWpm))
      : null,
    averageWpm: duration
      ? round(
          timeline.reduce(
            (sum, point) => sum + point.grossWpm * point.intervalSeconds,
            0,
          ) / duration,
        )
      : null,
    averageAccuracy: typedWords ? round((correctWords / typedWords) * 100) : 0,
  };
}

/**
 * Validate character comparison evidence.
 */
function validateCharacterComparison(comparison) {
  if (!comparison || typeof comparison !== "object") {
    return false;
  }

  const fields = [
    "expectedCharacters",
    "typedCharacters",
    "matchedCharacters",
    "substitutionCount",
    "missingCharacterCount",
    "extraCharacterCount",
    "editDistance",
  ];

  for (const field of fields) {
    if (!Number.isInteger(comparison[field]) || comparison[field] < 0) {
      return false;
    }
  }

  if (!Array.isArray(comparison.errors)) {
    return false;
  }

  if (
    comparison.expectedCharacters !==
    comparison.matchedCharacters +
      comparison.substitutionCount +
      comparison.missingCharacterCount
  ) {
    return false;
  }

  if (
    comparison.typedCharacters !==
    comparison.matchedCharacters +
      comparison.substitutionCount +
      comparison.extraCharacterCount
  ) {
    return false;
  }

  if (
    comparison.editDistance !==
    comparison.substitutionCount +
      comparison.missingCharacterCount +
      comparison.extraCharacterCount
  ) {
    return false;
  }

  return comparison.errors.every((error) => {
    if (!error || typeof error !== "object") {
      return false;
    }

    if (error.type === CHARACTER_ERROR_TYPES.SUBSTITUTION) {
      return (
        typeof error.expected === "string" &&
        typeof error.typed === "string" &&
        Number.isInteger(error.expectedIndex) &&
        error.expectedIndex > 0 &&
        Number.isInteger(error.typedIndex) &&
        error.typedIndex > 0
      );
    }

    if (error.type === CHARACTER_ERROR_TYPES.MISSING) {
      return (
        typeof error.expected === "string" &&
        error.typed === null &&
        Number.isInteger(error.expectedIndex) &&
        error.expectedIndex > 0 &&
        error.typedIndex === null
      );
    }

    if (error.type === CHARACTER_ERROR_TYPES.EXTRA) {
      return (
        error.expected === null &&
        typeof error.typed === "string" &&
        error.expectedIndex === null &&
        Number.isInteger(error.typedIndex) &&
        error.typedIndex > 0
      );
    }

    return false;
  });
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

  const counts = compareWords(normalizedExpected, normalizedTyped);

  const validElapsedSeconds = normalizeElapsedSeconds(elapsedSeconds);

  const elapsedMinutes = validElapsedSeconds / 60;

  let accuracy = 0;

  if (counts.expectedWords > 0) {
    accuracy = clamp(
      (counts.correctWords / counts.expectedWords) * 100,
      0,
      100,
    );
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

    // Raw character evidence only.
    // No full/half mistake classification happens here.
    characterMetrics: counts.characterMetrics,

    // Existing error arrays are retained.
    // Additional position and characterComparison fields are included.
    errors: counts.errors,

    accuracy: round(clamp(accuracy, 0, 100)),
    grossWpm: round(Math.max(0, grossWpm)),
    correctWpm: round(Math.max(0, correctWpm)),
    elapsedSeconds: validElapsedSeconds,
  };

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

  if (result.accuracy > 100) {
    return false;
  }

  if (
    result.elapsedSeconds === 0 &&
    (result.grossWpm !== 0 || result.correctWpm !== 0)
  ) {
    return false;
  }

  if (!validateWordCounts(result)) {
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
    result.errors.incorrect.length !== result.incorrectWords ||
    result.errors.missing.length !== result.missingWords ||
    result.errors.extra.length !== result.extraWords
  ) {
    return false;
  }

  // Validate incorrect word errors.
  for (const error of result.errors.incorrect) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      !Number.isInteger(error.typedIndex) ||
      error.typedIndex < 1 ||
      typeof error.expected !== "string" ||
      typeof error.typed !== "string" ||
      !validateTextPosition(error.expectedPosition) ||
      !validateTextPosition(error.typedPosition) ||
      !validateCharacterComparison(error.characterComparison)
    ) {
      return false;
    }
  }

  // Validate missing word errors.
  for (const error of result.errors.missing) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.word !== "string" ||
      !validateTextPosition(error.expectedPosition)
    ) {
      return false;
    }
  }

  // Validate extra word errors.
  for (const error of result.errors.extra) {
    if (
      !Number.isInteger(error.index) ||
      error.index < 1 ||
      typeof error.word !== "string" ||
      !validateTextPosition(error.typedPosition)
    ) {
      return false;
    }
  }

  if (!validateAggregateCharacterMetrics(result.characterMetrics)) {
    return false;
  }

  // Validate optional timeline.
  if (result.performanceTimeline !== undefined) {
    if (!Array.isArray(result.performanceTimeline)) {
      return false;
    }

    for (const point of result.performanceTimeline) {
      if (!Number.isInteger(point.minute) || point.minute < 1) {
        return false;
      }

      const fields = [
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

      for (const field of fields) {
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

/**
 * Validate text position.
 */
function validateTextPosition(position) {
  return (
    position !== null &&
    typeof position === "object" &&
    Number.isInteger(position.start) &&
    position.start >= 0 &&
    Number.isInteger(position.end) &&
    position.end >= position.start
  );
}

/**
 * Validate aggregate character metrics.
 */
function validateAggregateCharacterMetrics(metrics) {
  if (!metrics || typeof metrics !== "object") {
    return false;
  }

  const fields = [
    "comparedWords",
    "expectedCharacters",
    "typedCharacters",
    "matchedCharacters",
    "substitutionCount",
    "missingCharacterCount",
    "extraCharacterCount",
    "editDistance",
  ];

  for (const field of fields) {
    if (!Number.isInteger(metrics[field]) || metrics[field] < 0) {
      return false;
    }
  }

  return (
    metrics.expectedCharacters ===
      metrics.matchedCharacters +
        metrics.substitutionCount +
        metrics.missingCharacterCount &&
    metrics.typedCharacters ===
      metrics.matchedCharacters +
        metrics.substitutionCount +
        metrics.extraCharacterCount &&
    metrics.editDistance ===
      metrics.substitutionCount +
        metrics.missingCharacterCount +
        metrics.extraCharacterCount
  );
}

export {
  CORE_WORD_ENGINE_VERSION,
  DEFAULT_OPTIONS,
  CHARACTER_ERROR_TYPES,
  calculateWordResult,
  calculatePerformanceTimeline,
  validateWordResult,
  validateWordCounts,
  validateCharacterComparison,
  normalize,
  words,
  tokenizeWords,
  compareWords,
  compareWordCharacters,
};
