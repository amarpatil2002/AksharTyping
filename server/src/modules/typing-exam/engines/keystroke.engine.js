"use strict";

/**
 * Akshar AI - Keystroke metrics
 *
 * Counts key depressions the way exams measure them (KDPH), instead of
 * visible characters. A Devanagari conjunct such as "क्ष" is ONE grapheme but
 * THREE key presses (क + halant + ष), so CODE_POINT is the right unit for
 * KDPH-based exams.
 *
 * Reported values:
 *   typedKeystrokes   all counted keystrokes in the typed text (gross)
 *   alignedKeystrokes typed keystrokes that match the passage in order
 *                     (longest common subsequence); an upper bound on the
 *                     number of correct keystrokes. With byWord (WORD exams)
 *                     letters are matched only inside the paired word, and
 *                     the word must be more than half right to count
 *   errorKeystrokes   typed keystrokes that do not match the passage
 *   reachedKeystrokes passage keystrokes up to where the candidate stopped
 *
 * Limits: Shift / AltGr are not counted, because the text does not record
 * them. A dead-key or IME sequence is counted by the characters produced.
 */

import { applyTextRules } from "./textNormalization.js";
import { compareWords } from "./wordResult.engine.js";

const KEYSTROKE_ENGINE_VERSION = "1.4.0";

const DEFAULT_KEYSTROKE_RULES = Object.freeze({
  unit: "CODE_POINT",
  countSpaces: true,
  countEnter: true,
  countDigits: true,
  countPunctuation: true,
  ignoreZeroWidth: true,
  keystrokesPerWord: 5,
  // true: a Shift + key character counts as 2 key depressions.
  countShift: false,
  // Per layout overrides: [{ layout, sequence, presses }]
  keyCosts: [],
});

const MAX_TEXT_LENGTH = 100_000;
const MAX_ALIGNMENT_CELLS = 49_000_000;

const QWERTY_SHIFTED = /^[A-Z~!@#$%^&*()_+{}|:"<>?]$/;

// InScript puts the same sound on the same key in every Brahmic script, and the
// Unicode blocks (U+0900-U+0D7F) share those positions. These offsets inside a
// block are typed with Shift. Checked against Devanagari; verify other scripts
// with the exam authority and correct them through keyCosts if needed.
const INSCRIPT_SHIFTED_OFFSETS = new Set([
  0x01, 0x03, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0d, 0x0e, 0x0f, 0x10,
  0x11, 0x12, 0x13, 0x14, 0x16, 0x18, 0x19, 0x1b, 0x1d, 0x1e, 0x20, 0x22, 0x23,
  0x25, 0x27, 0x2b, 0x2d, 0x31, 0x33, 0x34, 0x36, 0x37, 0x45,
]);

const SHIFT_RULES = Object.freeze({
  QWERTY: (unit) => QWERTY_SHIFTED.test(unit),
  INSCRIPT: (unit) => {
    const code = unit.codePointAt(0);
    return (
      code >= 0x0900 &&
      code <= 0x0d7f &&
      INSCRIPT_SHIFTED_OFFSETS.has(code & 0x7f)
    );
  },
});

function round(value, places = 2) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function resolveKeystrokeRules(rules) {
  const source =
    rules && typeof rules.toObject === "function" ? rules.toObject() : rules;

  const resolved = { ...DEFAULT_KEYSTROKE_RULES };

  if (source && typeof source === "object" && !Array.isArray(source)) {
    for (const key of Object.keys(DEFAULT_KEYSTROKE_RULES)) {
      const value = source[key];
      if (value !== undefined && value !== null) resolved[key] = value;
    }
  }

  if (!["CODE_POINT", "GRAPHEME"].includes(resolved.unit)) {
    resolved.unit = DEFAULT_KEYSTROKE_RULES.unit;
  }

  for (const key of [
    "countSpaces",
    "countEnter",
    "countDigits",
    "countPunctuation",
    "ignoreZeroWidth",
  ]) {
    if (typeof resolved[key] !== "boolean") {
      resolved[key] = DEFAULT_KEYSTROKE_RULES[key];
    }
  }

  if (typeof resolved.countShift !== "boolean") resolved.countShift = false;
  if (!Array.isArray(resolved.keyCosts)) resolved.keyCosts = [];

  const perWord = Number(resolved.keystrokesPerWord);
  resolved.keystrokesPerWord =
    Number.isFinite(perWord) && perWord >= 1 && perWord <= 20
      ? perWord
      : DEFAULT_KEYSTROKE_RULES.keystrokesPerWord;

  return resolved;
}

// Text settings come from the exam (textMetadata / countingRules) through
// calculateKeystrokeMetrics; the defaults match the old behaviour.
const normalizationOf = (rules) => rules.unicodeNormalization || "NFC";

function cleanText(text, rules, locale) {
  return applyTextRules(text, {
    ignoreZeroWidth: rules.ignoreZeroWidth,
    normalizePunctuationVariants: rules.normalizePunctuationVariants !== false,
    unicodeNormalization: normalizationOf(rules),
    locale,
  }).replace(/\r\n?/g, "\n");
}

const PUNCTUATION_KEY = /^[\p{P}\p{S}]+$/u;
const isPunctuationKey = (key) => PUNCTUATION_KEY.test(key.value);

function splitUnits(text, rules, locale) {
  const value = cleanText(text, rules, locale);

  if (value.length > MAX_TEXT_LENGTH) {
    throw new RangeError("Text exceeds the maximum allowed length");
  }

  if (rules.unit === "GRAPHEME" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(locale || "und", {
      granularity: "grapheme",
    });
    return Array.from(segmenter.segment(value), (item) => item.segment);
  }

  return Array.from(value);
}

function isCounted(unit, rules) {
  if (unit === "\n") return rules.countEnter;
  if (/^\s+$/u.test(unit)) return rules.countSpaces;
  if (/^\p{Nd}+$/u.test(unit)) return rules.countDigits;
  if (/^[\p{P}\p{S}]+$/u.test(unit)) return rules.countPunctuation;
  return true;
}

// Turn text into [{ value, presses }]. A keyCosts sequence (longest first) is
// taken as one token; otherwise each unit is 1 press, plus 1 for Shift.
function toKeys(text, rules, locale, keyboardLayout) {
  const units = splitUnits(text, rules, locale);
  const costs = new Map();
  let longest = 1;

  for (const entry of rules.keyCosts) {
    if (entry?.layout !== keyboardLayout || !entry.sequence) continue;
    const sequence = String(entry.sequence).normalize(normalizationOf(rules));
    costs.set(sequence, Number(entry.presses));
    longest = Math.max(longest, Array.from(sequence).length);
  }

  const isShifted = rules.countShift ? SHIFT_RULES[keyboardLayout] : null;
  const keys = [];

  for (let index = 0; index < units.length; ) {
    let size = costs.size ? Math.min(longest, units.length - index) : 1;
    let value = units.slice(index, index + size).join("");

    while (size > 1 && !costs.has(value)) {
      size -= 1;
      value = units.slice(index, index + size).join("");
    }

    index += size;

    if (!costs.has(value) && !isCounted(value, rules)) continue;

    const presses = costs.get(value) ?? (isShifted?.(value) ? 2 : 1);
    keys.push({ value, presses });
  }

  return keys;
}

const totalPresses = (keys) => keys.reduce((sum, key) => sum + key.presses, 0);

function countKeystrokes(text, rules, locale, keyboardLayout) {
  return totalPresses(
    toKeys(text, resolveKeystrokeRules(rules), locale, keyboardLayout),
  );
}

// Number of passage keys the candidate reached (fewest mistakes, longest wins).
function reachedLength(expected, typed) {
  let previous = new Uint32Array(typed.length + 1);
  let current = new Uint32Array(typed.length + 1);

  for (let j = 0; j <= typed.length; j += 1) previous[j] = j;

  let reached = 0;
  let cost = typed.length;

  for (let i = 1; i <= expected.length; i += 1) {
    current[0] = i;

    for (let j = 1; j <= typed.length; j += 1) {
      current[j] = Math.min(
        previous[j - 1] + (expected[i - 1] === typed[j - 1] ? 0 : 1),
        previous[j] + 1,
        current[j - 1] + 1,
      );
    }

    if (current[typed.length] <= cost) {
      reached = i;
      cost = current[typed.length];
    }

    [previous, current] = [current, previous];
  }

  return reached;
}

// Longest common subsequence, weighted by key presses, with two rolling rows.
// Returns the aligned presses and how many passage keys were reached.
function countAligned(expectedKeys, typedKeys, caseSensitive, locale) {
  if (expectedKeys.length * typedKeys.length > MAX_ALIGNMENT_CELLS) {
    return null;
  }

  const fold = (key) =>
    caseSensitive
      ? key.value
      : key.value.toLocaleLowerCase(locale || undefined);

  const b = typedKeys.map(fold);
  const passage = expectedKeys.map(fold);
  const reachedKeys = reachedLength(passage, b);
  const a = passage.slice(0, reachedKeys);

  let previous = new Uint32Array(b.length + 1);
  let current = new Uint32Array(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      current[j] =
        a[i - 1] === b[j - 1]
          ? previous[j - 1] + typedKeys[j - 1].presses
          : Math.max(previous[j], current[j - 1]);
    }
    [previous, current] = [current, previous];
    current.fill(0);
  }

  return { aligned: previous[b.length], reachedKeys };
}

// Presses of the typed keys that match the expected keys in order, in one word.
function matchedPresses(expectedKeys, typedKeys, fold) {
  if (expectedKeys.length * typedKeys.length > MAX_ALIGNMENT_CELLS) return null;

  const a = expectedKeys.map(fold);
  const b = typedKeys.map(fold);
  let previous = new Uint32Array(b.length + 1);
  let current = new Uint32Array(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      current[j] =
        a[i - 1] === b[j - 1]
          ? previous[j - 1] + typedKeys[j - 1].presses
          : Math.max(previous[j], current[j - 1]);
    }
    [previous, current] = [current, previous];
  }

  return previous[b.length];
}

// WORD exams: pair the words first (same alignment idea as the word result),
// then match keys only inside each pair. Letters can no longer match across
// words, and a line break typed as a space is not an error.
//
// When the exam ignores punctuation, punctuation-only words are dropped from
// the pairing and punctuation keys are never errors (they are credited).
function countAlignedByWord({
  expectedText,
  typedText,
  config,
  caseSensitive,
  punctuationSensitive,
  locale,
  keyboardLayout,
}) {
  const split = (text) =>
    cleanText(text, config, locale).split(/\s+/u).filter(Boolean);
  const lower = (value) =>
    caseSensitive ? value : value.toLocaleLowerCase(locale || undefined);
  const keysOf = (text) => toKeys(text, config, locale, keyboardLayout);
  const strip = (keys) =>
    punctuationSensitive ? keys : keys.filter((key) => !isPunctuationKey(key));
  const pairKey = (word) =>
    lower(punctuationSensitive ? word : word.replace(/[\p{P}\p{S}]/gu, ""));

  let expected = split(expectedText);
  let typed = split(typedText);
  let credited = 0;

  if (!punctuationSensitive) {
    const onlyPunctuation = (word) => PUNCTUATION_KEY.test(word);
    for (const word of typed) {
      if (onlyPunctuation(word)) credited += totalPresses(keysOf(word));
    }
    expected = expected.filter((word) => !onlyPunctuation(word));
    typed = typed.filter((word) => !onlyPunctuation(word));
  }

  const { operations } = compareWords(
    expected.map(pairKey).join(" "),
    typed.map(pairKey).join(" "),
    { locale },
  );

  const spacePresses = totalPresses(keysOf(" "));
  let aligned = credited;
  let reachedWords = 0;

  for (const { index, typedIndex } of operations) {
    if (index) reachedWords = Math.max(reachedWords, index);

    // Skipped and extra words earn nothing.
    if (!index || !typedIndex) continue;

    const expectedKeys = keysOf(expected[index - 1]);
    const typedKeys = keysOf(typed[typedIndex - 1]);
    const expectedCompare = strip(expectedKeys);
    const typedCompare = strip(typedKeys);

    const matched = matchedPresses(expectedCompare, typedCompare, (key) =>
      lower(key.value),
    );
    if (matched === null) return null;
    // Half or less matched is a different word, not a typo.
    if (matched * 2 <= totalPresses(expectedCompare)) continue;

    aligned += matched + (totalPresses(typedKeys) - totalPresses(typedCompare));
    // The space that ended this word.
    if (typedIndex < typed.length) aligned += spacePresses;
  }

  return {
    aligned,
    reached: totalPresses(keysOf(expected.slice(0, reachedWords).join(" "))),
  };
}

// Character-style alignment. When the exam ignores punctuation, punctuation
// keys are left out of the matching and are never counted as errors.
function alignByKeys({
  expectedKeys,
  typedKeys,
  caseSensitive,
  punctuationSensitive,
  locale,
}) {
  const keep = (key) => punctuationSensitive || !isPunctuationKey(key);
  const expectedCompare = expectedKeys.filter(keep);
  const typedCompare = typedKeys.filter(keep);

  const result = countAligned(
    expectedCompare,
    typedCompare,
    caseSensitive,
    locale,
  );
  if (!result) return null;

  // Map "keys reached" back to passage presses, punctuation included.
  let seen = 0;
  let reached = 0;
  for (const key of expectedKeys) {
    if (seen >= result.reachedKeys) break;
    reached += key.presses;
    if (keep(key)) seen += 1;
  }

  return {
    aligned:
      result.aligned + totalPresses(typedKeys) - totalPresses(typedCompare),
    reached,
  };
}

function calculateKeystrokeMetrics({
  expectedText,
  typedText,
  elapsedSeconds,
  rules,
  caseSensitive = true,
  locale,
  keyboardLayout = null,
  byWord = false,
  // From the exam: countingRules / textMetadata.
  punctuationSensitive = true,
  normalizePunctuationVariants = true,
  unicodeNormalization = "NFC",
}) {
  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }
  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  const config = {
    ...resolveKeystrokeRules(rules),
    normalizePunctuationVariants: normalizePunctuationVariants !== false,
    unicodeNormalization,
  };

  const expectedKeys = toKeys(
    expectedText.trim(),
    config,
    locale,
    keyboardLayout,
  );
  const typedKeys = toKeys(typedText.trim(), config, locale, keyboardLayout);

  const expectedCount = totalPresses(expectedKeys);
  const typedCount = totalPresses(typedKeys);

  const alignment = byWord
    ? countAlignedByWord({
        expectedText,
        typedText,
        config,
        caseSensitive,
        punctuationSensitive: punctuationSensitive !== false,
        locale,
        keyboardLayout,
      })
    : alignByKeys({
        expectedKeys,
        typedKeys,
        caseSensitive,
        punctuationSensitive: punctuationSensitive !== false,
        locale,
      });
  const aligned = alignment ? Math.min(alignment.aligned, typedCount) : null;

  const seconds = Number(elapsedSeconds);
  const hours = Number.isFinite(seconds) && seconds > 0 ? seconds / 3600 : 0;
  const perWord = config.keystrokesPerWord;

  const rate = (count) => (hours > 0 && count !== null ? count / hours : 0);

  return {
    version: KEYSTROKE_ENGINE_VERSION,
    unit: config.unit,
    keyboardLayout,
    // false: Shift was asked for but no rule exists for this layout.
    shiftCounted: config.countShift && Boolean(SHIFT_RULES[keyboardLayout]),
    keystrokesPerWord: perWord,

    expectedKeystrokes: expectedCount,
    typedKeystrokes: typedCount,
    alignedKeystrokes: aligned,
    // null when the text is too long to align safely.
    errorKeystrokes:
      aligned === null ? null : Math.max(0, typedCount - aligned),
    reachedKeystrokes: alignment ? alignment.reached : null,
    keystrokeAccuracy:
      aligned === null || typedCount === 0
        ? null
        : round((aligned / typedCount) * 100),

    expectedStandardWords: round(expectedCount / perWord),
    typedStandardWords: round(typedCount / perWord),

    grossKdph: round(rate(typedCount)),
    alignedKdph: aligned === null ? null : round(rate(aligned)),

    grossStandardWpm: round(rate(typedCount) / 60 / perWord),
    alignedStandardWpm:
      aligned === null ? null : round(rate(aligned) / 60 / perWord),

    elapsedSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 0,
  };
}

export {
  KEYSTROKE_ENGINE_VERSION,
  DEFAULT_KEYSTROKE_RULES,
  resolveKeystrokeRules,
  countKeystrokes,
  calculateKeystrokeMetrics,
};
