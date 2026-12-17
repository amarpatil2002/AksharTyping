import { applyTextRules } from "./textNormalization.js";

const DEFAULT_OPTIONS = Object.freeze({
  caseSensitive: false,
  punctuationSensitive: true,
  whitespaceSensitive: false,
  locale: undefined,

  // Text rules (opt-in; the exam dispatcher enables them per exam).
  unicodeNormalization: "NFC",
  ignoreZeroWidth: false,
  normalizePunctuationVariants: false,

  // Event gaps greater than this are counted as pauses.
  pauseThresholdMs: 5000,

  // Resource limits to protect the server from oversized input.
  maxTextLength: 100000,
  maxTimelineSnapshots: 1001,
  maxInputEvents: 50000,
  maxWordAlignmentCells: 4000000,
  maxCharacterAlignmentCells: 4000000,
});

const CHARACTER_ERROR_TYPES = Object.freeze({
  SUBSTITUTION: "substitution",
  MISSING: "missing",
  EXTRA: "extra",
});

/* -------------------------------------------------------------------------- */
/* Basic helpers                                                              */
/* -------------------------------------------------------------------------- */

function round(value, places = 2) {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** places;
  const result = Math.round((value + Number.EPSILON) * factor) / factor;

  return Number.isFinite(result) ? result : 0;
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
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

function resolveElapsedSeconds(value) {
  if (typeof value === "number") {
    return normalizeElapsedSeconds(value);
  }

  if (!value || typeof value !== "object") {
    return 0;
  }

  if (Number.isFinite(value.elapsedSeconds)) {
    return normalizeElapsedSeconds(value.elapsedSeconds);
  }

  if (Number.isFinite(value.elapsedMs)) {
    return normalizeElapsedSeconds(value.elapsedMs / 1000);
  }

  return 0;
}

/* -------------------------------------------------------------------------- */
/* Unicode helpers                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Split text into Unicode grapheme clusters.
 *
 * This is more appropriate than Array.from() for Indic scripts because
 * combining marks and joined characters can form one visible grapheme.
 */
function graphemes(text, locale, unit = "GRAPHEME") {
  const value = String(text ?? "");

  if (unit === "CODE_POINT") return Array.from(value);

  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(locale || "und", {
      granularity: "grapheme",
    });

    return Array.from(segmenter.segment(value), (item) => item.segment);
  }

  // Fallback for older runtimes. This is code-point based, not fully
  // grapheme-aware. Use a Node runtime with Intl.Segmenter in production.
  return Array.from(value);
}

function countGraphemes(text, locale, unit) {
  return graphemes(text, locale, unit).length;
}

/**
 * Normalize text for comparison.
 *
 * Note: positions produced after normalization refer to normalized text,
 * not necessarily the original raw input's UTF-16 offsets.
 */
function normalize(text, options = {}) {
  const config = { ...DEFAULT_OPTIONS, ...options };

  let value = applyTextRules(String(text ?? ""), config);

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

/* -------------------------------------------------------------------------- */
/* Word tokenization                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Word indexes are 1-based.
 * start/end are 0-based UTF-16 offsets in the supplied text.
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

function words(text) {
  return tokenizeWords(text).map((token) => token.word);
}

function countEventWords(text) {
  return tokenizeWords(String(text ?? "")).length;
}

/* -------------------------------------------------------------------------- */
/* Character comparison inside a substituted word                            */
/* -------------------------------------------------------------------------- */

// WORD exams count incorrect, missing, and extra characters only while
// comparing a substituted word; this is not a full-text character result.
function compareWordCharacters(expectedWord, typedWord, options = {}) {
  const unit = options.segmentationUnit;
  const expectedChars = graphemes(expectedWord, options.locale, unit);
  const typedChars = graphemes(typedWord, options.locale, unit);

  const expectedCount = expectedChars.length;
  const typedCount = typedChars.length;

  if (
    (expectedCount + 1) * (typedCount + 1) >
    (options.maxCharacterAlignmentCells ??
      DEFAULT_OPTIONS.maxCharacterAlignmentCells)
  ) {
    throw new RangeError(
      "Word character comparison exceeds the alignment resource limit",
    );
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

    throw new Error("Unable to reconstruct character alignment");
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

/* -------------------------------------------------------------------------- */
/* Word sequence comparison                                                   */
/* -------------------------------------------------------------------------- */

function compareWords(expected, typed, options = {}) {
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
      operations: [],
      errors: {
        incorrect: [],
        missing: [],
        extra: [],
      },
    };
  }

  if (
    (expectedCount + 1) * (typedCount + 1) >
    (options.maxWordAlignmentCells ?? DEFAULT_OPTIONS.maxWordAlignmentCells)
  ) {
    throw new RangeError("Word alignment exceeds the resource limit");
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

  for (let i = 1; i <= expectedCount; i += 1) {
    for (let j = 1; j <= typedCount; j += 1) {
      const cost =
        expectedTokens[i - 1].word === typedTokens[j - 1].word ? 0 : 1;

      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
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

  // Word-by-word sequence up to the reached point, for mistake classification.
  const operations = [];

  function addCharacterMetrics(comparison) {
    // Totals for the WORD exam's incorrect-character evidence are accumulated here.
    characterMetrics.comparedWords += 1;
    characterMetrics.expectedCharacters += comparison.expectedCharacters;
    characterMetrics.typedCharacters += comparison.typedCharacters;
    characterMetrics.matchedCharacters += comparison.matchedCharacters;
    characterMetrics.substitutionCount += comparison.substitutionCount;
    characterMetrics.missingCharacterCount += comparison.missingCharacterCount;
    characterMetrics.extraCharacterCount += comparison.extraCharacterCount;
    characterMetrics.editDistance += comparison.editDistance;
  }

  // Where the candidate stopped (see the character engine).
  let reached = 0;

  for (let row = 1; row <= expectedCount; row += 1) {
    if (dp[row][typedCount] <= dp[reached][typedCount]) reached = row;
  }

  for (; i > reached; i -= 1) {
    const token = expectedTokens[i - 1];

    missingWords += 1;
    missingErrors.push({
      index: token.index,
      word: token.word,
      expectedPosition: { start: token.start, end: token.end },
    });
  }

  while (i > 0 || j > 0) {
    const expectedToken = i > 0 ? expectedTokens[i - 1] : null;
    const typedToken = j > 0 ? typedTokens[j - 1] : null;

    // Exact word.
    if (
      i > 0 &&
      j > 0 &&
      expectedToken.word === typedToken.word &&
      dp[i][j] === dp[i - 1][j - 1]
    ) {
      operations.push({
        type: "correct",
        index: expectedToken.index,
        typedIndex: typedToken.index,
        expected: expectedToken.word,
        typed: typedToken.word,
      });
      correctWords += 1;
      i -= 1;
      j -= 1;
      continue;
    }

    // Substituted word.
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      const comparison = compareWordCharacters(
        expectedToken.word,
        typedToken.word,
        options,
      );

      incorrectWords += 1;

      operations.push({
        type: "incorrect",
        index: expectedToken.index,
        typedIndex: typedToken.index,
        expected: expectedToken.word,
        typed: typedToken.word,
      });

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

        characterComparison: comparison,
      });

      addCharacterMetrics(comparison);

      i -= 1;
      j -= 1;
      continue;
    }

    // Missing word.
    if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      missingWords += 1;

      operations.push({
        type: "missing",
        index: expectedToken.index,
        expected: expectedToken.word,
      });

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

    // Extra word.
    if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) {
      extraWords += 1;

      operations.push({
        type: "extra",
        typedIndex: typedToken.index,
        typed: typedToken.word,
      });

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

    throw new Error("Unable to reconstruct word alignment");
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
    operations: operations.reverse(),

    errors: {
      incorrect: incorrectErrors,
      missing: missingErrors,
      extra: extraErrors,
    },
  };

  if (!validateWordCounts(result)) {
    throw new Error("Word comparison produced inconsistent counts");
  }

  return result;
}

function validateWordCounts(result) {
  if (!result || typeof result !== "object") return false;

  const fields = [
    "expectedWords",
    "typedWords",
    "correctWords",
    "incorrectWords",
    "missingWords",
    "extraWords",
  ];

  for (const field of fields) {
    if (!Number.isInteger(result[field]) || result[field] < 0) {
      return false;
    }
  }

  return (
    result.expectedWords ===
      result.correctWords + result.incorrectWords + result.missingWords &&
    result.typedWords ===
      result.correctWords + result.incorrectWords + result.extraWords
  );
}

/* -------------------------------------------------------------------------- */
/* Input-event replay and analytics                                           */
/* -------------------------------------------------------------------------- */

/**
 * Replay browser input events.
 *
 * Browser text-input offsets are UTF-16 offsets. Do not convert these
 * offsets to grapheme indexes before replaying the events.
 *
 * Returns the reconstructed text and event analytics.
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

  const countsByInputType = {};
  const countsByInputSource = {};

  let insertionCount = 0;
  let deletionCount = 0;
  let replacementCount = 0;
  let backspaceCount = 0;
  let forwardDeleteCount = 0;

  let insertedCharacters = 0;
  let deletedCharacters = 0;

  let insertedWordTokens = 0;
  let deletedWordTokens = 0;

  let correctionEvents = 0;

  let firstElapsedMs = null;
  let lastElapsedMs = null;

  let pauseCount = 0;
  let longestPauseMs = 0;
  let idleEventGapMs = 0;
  let shortEventGapMs = 0;

  const pauseThresholdMs = Math.max(
    0,
    Number(options.pauseThresholdMs) || DEFAULT_OPTIONS.pauseThresholdMs,
  );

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
      !inputType ||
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
      throw new Error(
        `Input event deletedText does not match current text at index ${index}`,
      );
    }

    const isInsertion =
      inputType.startsWith("insert") || insertedText.length > 0;

    const isDeletion = inputType.startsWith("delete") || deletedText.length > 0;

    if (!isInsertion && !isDeletion) {
      throw new TypeError(
        `Unsupported input event operation at index ${index}`,
      );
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
      insertedCharacters += countGraphemes(insertedText, options.locale);
      insertedWordTokens += countEventWords(insertedText);
    }

    if (isDeletion) {
      deletionCount += 1;
      deletedCharacters += countGraphemes(deletedText, options.locale);
      deletedWordTokens += countEventWords(deletedText);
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
        idleEventGapMs += gap;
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
      "Replayed input events do not reconstruct the submitted typedText",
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

    // These count whitespace-separated tokens inside each event payload.
    // A word split across multiple events can be counted more than once.
    insertedWordTokens,
    deletedWordTokens,

    correctionEvents,

    correctionRate: round(
      totalEvents > 0 ? (correctionEvents / totalEvents) * 100 : 0,
    ),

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
      longEventGapSeconds: round(idleEventGapMs / 1000, 3),

      pauseCount,
      longestPauseSeconds: round(longestPauseMs / 1000, 3),
      pauseThresholdMs,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Performance timeline                                                       */
/* -------------------------------------------------------------------------- */

function normalizePerformanceTimeline(
  performanceTimeline,
  elapsedSeconds,
  options = {},
) {
  if (performanceTimeline === undefined || performanceTimeline === null) {
    return [];
  }

  if (!Array.isArray(performanceTimeline)) {
    throw new TypeError("performanceTimeline must be an array");
  }

  if (performanceTimeline.length > options.maxTimelineSnapshots) {
    throw new RangeError("Too many performance timeline snapshots");
  }

  const normalized = [];
  let previousElapsedMs = -1;

  for (let index = 0; index < performanceTimeline.length; index += 1) {
    const snapshot = performanceTimeline[index];

    if (
      !snapshot ||
      typeof snapshot !== "object" ||
      typeof snapshot.typedText !== "string" ||
      !Number.isFinite(snapshot.elapsedMs) ||
      snapshot.elapsedMs <= previousElapsedMs ||
      snapshot.elapsedMs < 0
    ) {
      throw new TypeError(
        `Invalid performance timeline snapshot at index ${index}`,
      );
    }

    if (snapshot.typedText.length > options.maxTextLength) {
      throw new RangeError(
        `Timeline text exceeds maximum length at index ${index}`,
      );
    }

    if (elapsedSeconds > 0 && snapshot.elapsedMs > elapsedSeconds * 1000) {
      throw new RangeError(
        `Timeline snapshot is later than the attempt duration at index ${index}`,
      );
    }

    normalized.push({
      elapsedMs: snapshot.elapsedMs,
      elapsedSeconds: snapshot.elapsedMs / 1000,
      typedText: snapshot.typedText,
    });

    previousElapsedMs = snapshot.elapsedMs;
  }

  return normalized;
}

function calculatePerformanceTimeline({
  expectedText,
  performanceTimeline,
  options = {},
}) {
  if (!Array.isArray(performanceTimeline) || performanceTimeline.length === 0) {
    return [];
  }

  const result = [];

  let previous = {
    elapsedMs: 0,
    elapsedSeconds: 0,
    typedText: "",
  };

  for (let index = 0; index < performanceTimeline.length; index += 1) {
    const current = performanceTimeline[index];

    const normalizedExpected = normalize(expectedText, options);
    const normalizedPrevious = normalize(previous.typedText, options);
    const normalizedCurrent = normalize(current.typedText, options);

    const previousCounts = compareWords(
      normalizedExpected,
      normalizedPrevious,
      options,
    );

    const currentCounts = compareWords(
      normalizedExpected,
      normalizedCurrent,
      options,
    );

    const elapsedSeconds = current.elapsedSeconds;
    const elapsedMinutes = elapsedSeconds / 60;

    const intervalSeconds = current.elapsedSeconds - previous.elapsedSeconds;

    result.push({
      snapshot: index + 1,

      elapsedMs: current.elapsedMs,
      elapsedSeconds: round(current.elapsedSeconds, 3),

      intervalStartMs: previous.elapsedMs,
      intervalEndMs: current.elapsedMs,
      intervalSeconds: round(intervalSeconds, 3),

      // Cumulative result at this snapshot.
      expectedWords: currentCounts.expectedWords,
      typedWords: currentCounts.typedWords,
      correctWords: currentCounts.correctWords,
      incorrectWords: currentCounts.incorrectWords,
      missingWords: currentCounts.missingWords,
      extraWords: currentCounts.extraWords,

      accuracy:
        currentCounts.expectedWords > 0
          ? round(
              (currentCounts.correctWords / currentCounts.expectedWords) * 100,
            )
          : 0,

      grossWpm:
        elapsedMinutes > 0
          ? round(currentCounts.typedWords / elapsedMinutes)
          : 0,

      correctWpm:
        elapsedMinutes > 0
          ? round(currentCounts.correctWords / elapsedMinutes)
          : 0,

      // Signed net changes. Negative values are meaningful when a
      // correction changes the cumulative comparison result.
      netTypedWordsChange: currentCounts.typedWords - previousCounts.typedWords,

      netCorrectWordsChange:
        currentCounts.correctWords - previousCounts.correctWords,

      netIncorrectWordsChange:
        currentCounts.incorrectWords - previousCounts.incorrectWords,

      netMissingWordsChange:
        currentCounts.missingWords - previousCounts.missingWords,

      netExtraWordsChange: currentCounts.extraWords - previousCounts.extraWords,
    });

    previous = current;
  }

  return result;
}

function summarizePerformanceTimeline(timeline) {
  if (!Array.isArray(timeline) || timeline.length === 0) {
    return {
      available: false,
      snapshotCount: 0,
      highestGrossWpm: null,
      highestCorrectWpm: null,
      averageSnapshotGrossWpm: null,
      averageSnapshotCorrectWpm: null,
    };
  }

  const grossValues = timeline.map((point) => point.grossWpm);
  const correctValues = timeline.map((point) => point.correctWpm);

  return {
    available: true,
    snapshotCount: timeline.length,

    highestGrossWpm: round(Math.max(...grossValues)),
    highestCorrectWpm: round(Math.max(...correctValues)),

    averageSnapshotGrossWpm: round(
      grossValues.reduce((sum, value) => sum + value, 0) / grossValues.length,
    ),

    averageSnapshotCorrectWpm: round(
      correctValues.reduce((sum, value) => sum + value, 0) /
        correctValues.length,
    ),

    firstSnapshotSeconds: timeline[0].elapsedSeconds,
    lastSnapshotSeconds: timeline[timeline.length - 1].elapsedSeconds,
  };
}

/* -------------------------------------------------------------------------- */
/* Result validation                                                          */
/* -------------------------------------------------------------------------- */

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
    if (!error || typeof error !== "object") return false;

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

function validateAggregateCharacterMetrics(metrics) {
  if (!metrics || typeof metrics !== "object") return false;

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

function validateWordResult(result) {
  if (!result || typeof result !== "object") return false;

  if (!validateWordCounts(result)) return false;

  const numericFields = [
    "accuracy",
    "grossWpm",
    "correctWpm",
    "elapsedSeconds",
    "typedCharacters",
    "expectedCharacters",
  ];

  for (const field of numericFields) {
    if (!Number.isFinite(result[field]) || result[field] < 0) {
      return false;
    }
  }

  if (result.accuracy > 100) return false;

  if (
    result.elapsedSeconds === 0 &&
    (result.grossWpm !== 0 || result.correctWpm !== 0)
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
    result.errors.incorrect.length !== result.incorrectWords ||
    result.errors.missing.length !== result.missingWords ||
    result.errors.extra.length !== result.extraWords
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
      typeof error.typed !== "string" ||
      !validateTextPosition(error.expectedPosition) ||
      !validateTextPosition(error.typedPosition) ||
      !validateCharacterComparison(error.characterComparison)
    ) {
      return false;
    }
  }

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

  if (
    result.performanceTimeline !== undefined &&
    !Array.isArray(result.performanceTimeline)
  ) {
    return false;
  }

  return true;
}

/* -------------------------------------------------------------------------- */
/* Main WORD result                                                           */
/* -------------------------------------------------------------------------- */

function calculateWordResult({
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

  assertText(expectedText, "expectedText", config.maxTextLength);
  assertText(typedText, "typedText", config.maxTextLength);

  const validElapsedSeconds = normalizeElapsedSeconds(elapsedSeconds);

  const normalizedExpected = normalize(expectedText, config);
  const normalizedTyped = normalize(typedText, config);

  const counts = compareWords(normalizedExpected, normalizedTyped, config);

  const expectedCharacters = countGraphemes(
    normalizedExpected,
    config.locale,
    config.segmentationUnit,
  );

  const typedCharacters = countGraphemes(
    normalizedTyped,
    config.locale,
    config.segmentationUnit,
  );

  const elapsedMinutes = validElapsedSeconds / 60;

  const accuracy =
    counts.expectedWords > 0
      ? (counts.correctWords / counts.expectedWords) * 100
      : 0;

  const grossWpm = elapsedMinutes > 0 ? counts.typedWords / elapsedMinutes : 0;

  const correctWpm =
    elapsedMinutes > 0 ? counts.correctWords / elapsedMinutes : 0;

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
    expectedWords: counts.expectedWords,
    typedWords: counts.typedWords,

    correctWords: counts.correctWords,
    incorrectWords: counts.incorrectWords,
    missingWords: counts.missingWords,
    extraWords: counts.extraWords,

    expectedCharacters,
    typedCharacters,

    // Character comparison evidence inside substituted words only.
    // This is not a full-text character scoring result.
    characterMetrics: counts.characterMetrics,

    errors: counts.errors,

    accuracy: round(clamp(accuracy, 0, 100)),
    grossWpm: round(Math.max(0, grossWpm)),
    correctWpm: round(Math.max(0, correctWpm)),

    elapsedSeconds: validElapsedSeconds,

    performanceTimeline: timeline,
    performanceSummary: summarizePerformanceTimeline(timeline),

    inputAnalytics,
  };

  if (!validateWordResult(result)) {
    throw new Error("WORD result validation failed");
  }

  return result;
}

/* -------------------------------------------------------------------------- */
/* Exports                                                                    */
/* -------------------------------------------------------------------------- */

export {
  DEFAULT_OPTIONS,
  CHARACTER_ERROR_TYPES,
  calculateWordResult,
  calculatePerformanceTimeline,
  calculateInputAnalytics,
  normalizePerformanceTimeline,
  validateWordResult,
  validateWordCounts,
  validateCharacterComparison,
  normalize,
  words,
  tokenizeWords,
  graphemes,
  countGraphemes,
  compareWords,
  compareWordCharacters,
};
