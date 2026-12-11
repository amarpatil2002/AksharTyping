/**
 * Akshar AI - Generic mistake classification (core engine)
 *
 * This module is exam independent. It answers one question:
 *
 *   "What kind of mistakes did the candidate make, and how severe is each
 *    one under the rules this exam uses?"
 *
 * It never decides marks, pass / fail or qualification. Exam engines read the
 * summary returned here and apply their own formula.
 *
 * How it works
 * ------------
 * 1. The typed text is aligned with the passage word by word. The alignment
 *    is always STRICT (case, punctuation and symbols are compared), so every
 *    kind of difference is visible.
 * 2. Every wrong word is classified into one category (SPELLING, DIACRITIC,
 *    PUNCTUATION, CAPITALISATION, SPACING, TRANSPOSITION, ...).
 * 3. The rules give each category a severity:
 *      FULL    counts as one mistake
 *      HALF    counts as `halfMistakeWeight` (default 0.5)
 *      IGNORE  reported, but never counted
 *    If `halfMistakeEnabled` is false, every HALF is treated as FULL.
 * 4. A generic penalty is derived from the weighted total: error percentage,
 *    accuracy, gross and net speed.
 *
 * Only text the candidate reached is judged. A passage that was never typed
 * is not a mistake here (exam engines use the word counts for that).
 */

import { compareWords, normalize } from "./wordResult.engine.js";
import {
  DEFAULT_MISTAKE_RULES,
  DEFAULT_MISTAKE_SEVERITY,
  ERROR_BASES,
  MISTAKE_PRESETS,
  MISTAKE_SEVERITIES,
  SPEED_BASES,
} from "../config/constants.js";

const MISTAKE_ENGINE_VERSION = "2.0.0";

const PUNCTUATION =
  /[\p{Sentence_Terminal}\p{Pd}\p{Ps}\p{Pe}\p{Pi}\p{Pf},;:'"\u060C\u061B]/gu;
const PUNCTUATION_AND_SYMBOLS = /[\p{P}\p{S}]/gu;
const COMBINING_MARKS = /\p{M}/gu;

const SEVERITY_RANK = Object.freeze({ IGNORE: 0, HALF: 1, FULL: 2 });

const round = (value, places = 2) => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

function toPlain(value) {
  if (value && typeof value.toObject === "function") return value.toObject();
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

/* -------------------------------------------------------------------------- */
/* Rules                                                                      */
/* -------------------------------------------------------------------------- */

function assertRange(name, value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(
      `mistakeRules.${name} must be a number from ${min} to ${max}`,
    );
  }
}

/**
 * Merge rule sources. Later sources win:
 *   defaults < (sources in the order given)
 * Typical order: counting-derived < exam engine policy < exam document.
 *
 * A source may name a `preset` (see MISTAKE_PRESETS). The preset is applied
 * first, then the other fields of that same source override it.
 *
 * Invalid values throw. A rule that silently falls back to a default would
 * change marks without anyone noticing.
 */
function resolveMistakeRules(...sources) {
  const rules = { ...DEFAULT_MISTAKE_RULES };
  const severity = { ...DEFAULT_MISTAKE_SEVERITY };
  const warnings = [];
  const appliedPresets = [];

  const apply = (source) => {
    for (const [key, value] of Object.entries(source)) {
      if (value === undefined || value === null || key === "preset") continue;

      if (key === "severity") {
        for (const [category, level] of Object.entries(toPlain(value))) {
          if (!level) continue;

          if (!(category in DEFAULT_MISTAKE_SEVERITY)) {
            warnings.push(`UNKNOWN_CATEGORY:${category}`);
            continue;
          }

          if (!MISTAKE_SEVERITIES.includes(level)) {
            throw new TypeError(
              `mistakeRules.severity.${category} must be one of ${MISTAKE_SEVERITIES.join(", ")}`,
            );
          }

          severity[category] = level;
        }
        continue;
      }

      if (!(key in DEFAULT_MISTAKE_RULES) && key !== "customRules") {
        warnings.push(`UNKNOWN_RULE:${key}`);
        continue;
      }

      rules[key] = value;
    }
  };

  for (const raw of sources) {
    const source = toPlain(raw);

    if (source.preset !== undefined && source.preset !== null) {
      const preset = MISTAKE_PRESETS[source.preset];

      if (!preset) {
        throw new TypeError(`Unknown mistake preset: ${source.preset}`);
      }

      appliedPresets.push(source.preset);
      apply(preset);
    }

    apply(source);
  }

  for (const key of ["enabled", "halfMistakeEnabled"]) {
    if (typeof rules[key] !== "boolean") {
      throw new TypeError(`mistakeRules.${key} must be a boolean`);
    }
  }

  assertRange("halfMistakeWeight", Number(rules.halfMistakeWeight), 0, 1);
  assertRange(
    "penaltyWordsPerMistake",
    Number(rules.penaltyWordsPerMistake),
    0,
    50,
  );
  assertRange("freeErrorPercentage", Number(rules.freeErrorPercentage), 0, 100);
  assertRange("maxRecords", Number(rules.maxRecords), 0, 5000);

  if (!SPEED_BASES.includes(rules.speedBasis)) {
    throw new TypeError(
      `mistakeRules.speedBasis must be one of ${SPEED_BASES.join(", ")}`,
    );
  }

  if (!ERROR_BASES.includes(rules.errorBase)) {
    throw new TypeError(
      `mistakeRules.errorBase must be one of ${ERROR_BASES.join(", ")}`,
    );
  }

  return {
    ...rules,
    halfMistakeWeight: Number(rules.halfMistakeWeight),
    penaltyWordsPerMistake: Number(rules.penaltyWordsPerMistake),
    freeErrorPercentage: Number(rules.freeErrorPercentage),
    maxRecords: Math.floor(Number(rules.maxRecords)),
    severity,
    presets: appliedPresets,
    warnings,
  };
}

/**
 * The comparison is always strict, so a counting option that says "ignore
 * capitals" or "ignore punctuation" has to become a severity instead.
 * Used as the lowest-priority rule source: an exam can still override it.
 */
function rulesFromCounting(options = {}) {
  const severity = {};

  if (options.caseSensitive === false) {
    severity.CAPITALISATION = "IGNORE";
  }

  if (options.punctuationSensitive === false) {
    severity.PUNCTUATION = "IGNORE";
    severity.SYMBOL = "IGNORE";
  }

  return Object.keys(severity).length ? { severity } : {};
}

/* -------------------------------------------------------------------------- */
/* Classification                                                             */
/* -------------------------------------------------------------------------- */

const stripMarks = (word) => word.normalize("NFD").replace(COMBINING_MARKS, "");

// Every category that applies to one wrong word.
function classifySubstitution(expected, typed, locale) {
  const lower = (word) => word.toLocaleLowerCase(locale || undefined);
  const bare = (word) => word.replace(PUNCTUATION_AND_SYMBOLS, "");
  const noPunctuation = (word) => word.replace(PUNCTUATION, "");

  if (lower(expected) === lower(typed)) return ["CAPITALISATION"];

  const a = bare(expected);
  const b = bare(typed);

  // Same letters and digits: only punctuation / symbols / capitals differ.
  if (a && lower(a) === lower(b)) {
    const categories = [];

    if (a !== b) categories.push("CAPITALISATION");

    if (lower(noPunctuation(expected)) === lower(noPunctuation(typed))) {
      categories.push("PUNCTUATION");
    } else {
      categories.push("SYMBOL");
    }

    return categories;
  }

  if (/\p{Nd}/u.test(expected + typed)) return ["NUMBER"];
  if (b && a.startsWith(b)) return ["INCOMPLETE_WORD"];
  if (!a && !b) {
    return [/^[\p{P}]+$/u.test(expected) ? "PUNCTUATION" : "SYMBOL"];
  }

  // Same base letters, wrong matra / nukta / halant / accent.
  const baseA = stripMarks(a);
  if (baseA && baseA === stripMarks(b)) return ["DIACRITIC"];

  return ["SPELLING"];
}

// A skipped or extra word.
function classifySingle(word, fallback) {
  if (word.replace(PUNCTUATION, "") === "") return "PUNCTUATION";
  if (word.replace(PUNCTUATION_AND_SYMBOLS, "") === "") return "SYMBOL";
  if (/\p{Nd}/u.test(word)) return "NUMBER";
  return fallback;
}

// Mistakes that involve two or three neighbouring words.
function matchGroup(operations, i) {
  const [x, y, z] = [operations[i], operations[i + 1], operations[i + 2]];
  if (!y) return null;

  const kinds = `${x.type},${y.type}`;

  // "of the" typed as "ofthe"
  if (
    (kinds === "incorrect,missing" || kinds === "missing,incorrect") &&
    (x.typed ?? y.typed) === x.expected + y.expected
  ) {
    return { type: "SPACING", size: 2 };
  }

  // "the" typed as "th e"
  if (
    (kinds === "incorrect,extra" || kinds === "extra,incorrect") &&
    (x.expected ?? y.expected) === x.typed + y.typed
  ) {
    return { type: "SPACING", size: 2 };
  }

  // "the state" typed as "state the"
  if (
    kinds === "incorrect,incorrect" &&
    x.expected === y.typed &&
    y.expected === x.typed
  ) {
    return { type: "TRANSPOSITION", size: 2 };
  }

  if (
    z &&
    y.type === "correct" &&
    ((x.type === "missing" && z.type === "extra" && x.expected === z.typed) ||
      (x.type === "extra" && z.type === "missing" && x.typed === z.expected))
  ) {
    return { type: "TRANSPOSITION", size: 3 };
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * @returns {object|null} null when the rules switch mistakes off.
 *
 * Result fields exam engines may rely on:
 *   fullMistakes, halfMistakes, ignoredMistakes   counts by severity
 *   totalMistakes        weighted: full + half * halfMistakeWeight
 *   penalisedMistakes    totalMistakes after freeErrorPercentage
 *   errorPercentage      totalMistakes / error base words * 100 (or null)
 *   accuracy             100 - errorPercentage (or null)
 *   grossWpm, netWpm     speed before / after the penalty
 *   expectedWords, typedWords, reachedWords
 *   byType               { CATEGORY: { count, severity, weight } }
 *   records              capped list, see rules.maxRecords
 *   rules                snapshot of the rules that were applied
 */
function calculateMistakes({
  expectedText,
  typedText,
  options = {},
  rules = resolveMistakeRules(rulesFromCounting(options)),
  elapsedSeconds,
  keystrokes = null,
}) {
  if (rules.enabled === false) return null;

  // Strict on purpose. The rules, not the comparison, decide what is ignored.
  const strict = {
    ...options,
    caseSensitive: true,
    punctuationSensitive: true,
  };

  const typed = normalize(typedText, strict);
  const { operations, typedWords, expectedWords } = compareWords(
    normalize(expectedText, strict),
    typed,
    strict,
  );

  const severityOf = (category) => {
    const level = rules.severity[category] ?? "FULL";
    return level === "HALF" && !rules.halfMistakeEnabled ? "FULL" : level;
  };

  const weightOf = (severity) =>
    severity === "FULL" ? 1 : severity === "HALF" ? rules.halfMistakeWeight : 0;

  const records = [];
  const counts = { FULL: 0, HALF: 0, IGNORE: 0 };
  const byType = {};

  // One wrong word is one mistake, taken at its most severe category.
  const add = (categories, group, operation) => {
    const category = categories.reduce((worst, next) =>
      SEVERITY_RANK[severityOf(next)] > SEVERITY_RANK[severityOf(worst)]
        ? next
        : worst,
    );
    const severity = severityOf(category);

    counts[severity] += 1;
    byType[category] ??= { count: 0, severity, weight: weightOf(severity) };
    byType[category].count += 1;

    if (records.length >= rules.maxRecords) return;

    records.push({
      type: category,
      categories,
      severity,
      weight: weightOf(severity),
      operation,
      index: group.find((item) => item.index)?.index ?? null,
      typedIndex: group.find((item) => item.typedIndex)?.typedIndex ?? null,
      expected: group
        .map((item) => item.expected)
        .filter(Boolean)
        .join(" "),
      typed: group
        .map((item) => item.typed)
        .filter(Boolean)
        .join(" "),
    });
  };

  let previousTyped = null;

  for (let i = 0; i < operations.length; i += 1) {
    const operation = operations[i];
    const group = matchGroup(operations, i);

    if (group) {
      const members = operations.slice(i, i + group.size);
      add([group.type], members, "GROUP");
      previousTyped = members.findLast((item) => item.typed)?.typed;
      i += group.size - 1;
      continue;
    }

    if (operation.type === "incorrect") {
      add(
        classifySubstitution(
          operation.expected,
          operation.typed,
          options.locale,
        ),
        [operation],
        "SUBSTITUTION",
      );
    } else if (operation.type === "missing") {
      add(
        [classifySingle(operation.expected, "OMISSION")],
        [operation],
        "OMISSION",
      );
    } else if (operation.type === "extra") {
      const repeated =
        operation.typed === previousTyped ||
        operation.typed === operations[i + 1]?.typed;

      add(
        [repeated ? "REPETITION" : classifySingle(operation.typed, "ADDITION")],
        [operation],
        "ADDITION",
      );
    }

    if (operation.typed) previousTyped = operation.typed;
  }

  const full = counts.FULL;
  const half = counts.HALF;
  const total = full + half * rules.halfMistakeWeight;
  const recordCount = full + half + counts.IGNORE;

  // Speed and error percentage after applying the exam's rules.
  const perWord = keystrokes?.keystrokesPerWord ?? 5;
  const units =
    rules.speedBasis === "STANDARD_WORDS"
      ? (keystrokes?.typedStandardWords ??
        Array.from(typed.trim()).length / perWord)
      : typedWords;

  const reachedWords = operations.filter(
    (item) => item.type !== "extra",
  ).length;
  const base = rules.errorBase === "PASSAGE_WORDS" ? reachedWords : units;

  const penalised = Math.max(
    0,
    total - (rules.freeErrorPercentage / 100) * units,
  );

  const seconds = Number(elapsedSeconds);
  const minutes = Number.isFinite(seconds) && seconds > 0 ? seconds / 60 : 0;
  const perMinute = (count) => (minutes ? round(count / minutes) : 0);
  const errorPercentage =
    base > 0 ? round(Math.min(100, (total / base) * 100)) : null;

  return {
    version: MISTAKE_ENGINE_VERSION,

    fullMistakes: full,
    halfMistakes: half,
    ignoredMistakes: counts.IGNORE,
    totalMistakes: round(total),
    penalisedMistakes: round(penalised),

    errorPercentage,
    accuracy: errorPercentage === null ? null : round(100 - errorPercentage),

    grossWpm: perMinute(units),
    netWpm: perMinute(
      Math.max(0, units - penalised * rules.penaltyWordsPerMistake),
    ),

    expectedWords,
    typedWords,
    // Passage words up to where the candidate stopped.
    reachedWords,
    errorBaseWords: round(base),

    byType,
    records,
    recordCount,
    recordsTruncated: recordCount > records.length,

    // Snapshot, so an old result stays explainable after the exam changes.
    rules,
  };
}

export {
  MISTAKE_ENGINE_VERSION,
  calculateMistakes,
  resolveMistakeRules,
  rulesFromCounting,
};
