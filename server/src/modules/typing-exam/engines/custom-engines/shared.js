/**
 * Helpers shared by every exam-specific engine.
 *
 * An exam engine does three things only:
 *   1. read the core result (counts, speed, mistakes, keystrokes),
 *   2. apply the exam's own formula (marks, limits, minimum speed),
 *   3. return the verdict.
 *
 * Detecting and classifying mistakes is the core engine's job, so it is never
 * repeated here.
 */

function round(value, precision = 2) {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** precision;

  return Number(
    (Math.round((value + Number.EPSILON) * factor) / factor).toFixed(precision),
  );
}

function getWordCoreResult(coreResult) {
  if (!coreResult || typeof coreResult !== "object") {
    throw new TypeError("coreResult is required");
  }

  const word = coreResult.word ?? coreResult.hybrid?.word ?? coreResult;

  if (!word || typeof word !== "object" || Array.isArray(word)) {
    throw new TypeError("Valid WORD core result is required");
  }

  return word;
}

const COUNT_FIELDS = Object.freeze([
  "expectedWords",
  "typedWords",
  "correctWords",
  "incorrectWords",
  "missingWords",
  "extraWords",
]);

/** Validated word counts. Throws when the core result is inconsistent. */
function readWordCounts(word) {
  const counts = {};

  for (const field of COUNT_FIELDS) {
    const value = Number(word[field]);

    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`Invalid core result field: ${field}`);
    }

    counts[field] = value;
  }

  if (
    counts.correctWords + counts.incorrectWords + counts.missingWords !==
    counts.expectedWords
  ) {
    throw new Error("Expected word counts are inconsistent");
  }

  if (
    counts.correctWords + counts.incorrectWords + counts.extraWords !==
    counts.typedWords
  ) {
    throw new Error("Typed word counts are inconsistent");
  }

  return counts;
}

function readNumber(word, field, { min = 0, max = Infinity } = {}) {
  const value = Number(word[field]);

  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`Invalid ${field} in core result`);
  }

  return value;
}

/**
 * The core mistake summary. Exams that judge by mistakes call this and fail
 * loudly when it is missing, instead of guessing from word counts.
 */
function requireMistakes(word) {
  const mistakes = word.mistakes;

  if (!mistakes || typeof mistakes !== "object") {
    throw new Error(
      "Core result has no mistake summary. Mistake rules must be enabled for this exam.",
    );
  }

  for (const field of ["fullMistakes", "halfMistakes", "totalMistakes"]) {
    if (!Number.isFinite(mistakes[field]) || mistakes[field] < 0) {
      throw new Error(`Invalid mistakes.${field} in core result`);
    }
  }

  return mistakes;
}

/** Compact mistake report for the exam result (no per-word records). */
function summarizeMistakes(mistakes) {
  if (!mistakes) return null;

  return {
    full: mistakes.fullMistakes,
    half: mistakes.halfMistakes,
    ignored: mistakes.ignoredMistakes,
    total: mistakes.totalMistakes,
    penalised: mistakes.penalisedMistakes,
    errorPercentage: mistakes.errorPercentage,
    accuracy: mistakes.accuracy,
    netWpm: mistakes.netWpm,
    byType: mistakes.byType,
    halfMistakeEnabled: mistakes.rules?.halfMistakeEnabled ?? null,
    halfMistakeWeight: mistakes.rules?.halfMistakeWeight ?? null,
  };
}

function summarizeKeystrokes(keystrokes) {
  if (!keystrokes) return null;

  return {
    unit: keystrokes.unit,
    layout: keystrokes.keyboardLayout ?? null,
    layoutSource: keystrokes.keyboardLayoutSource ?? null,
    layoutAllowed: keystrokes.keyboardLayoutAllowed ?? null,
    rulesSource: keystrokes.rulesSource ?? null,
    shiftCounted: keystrokes.shiftCounted ?? false,
    keystrokesPerWord: keystrokes.keystrokesPerWord ?? null,
    expected: keystrokes.expectedKeystrokes,
    reached: keystrokes.reachedKeystrokes ?? null,
    typed: keystrokes.typedKeystrokes,
    matched: keystrokes.alignedKeystrokes,
    errors: keystrokes.errorKeystrokes ?? null,
    accuracy: keystrokes.keystrokeAccuracy ?? null,
    grossKdph: keystrokes.grossKdph,
    alignedKdph: keystrokes.alignedKdph,
    typedStandardWords: keystrokes.typedStandardWords ?? null,
    grossStandardWpm: keystrokes.grossStandardWpm ?? null,
    alignedStandardWpm: keystrokes.alignedStandardWpm ?? null,
  };
}

export {
  round,
  getWordCoreResult,
  readWordCounts,
  readNumber,
  requireMistakes,
  summarizeMistakes,
  summarizeKeystrokes,
};
