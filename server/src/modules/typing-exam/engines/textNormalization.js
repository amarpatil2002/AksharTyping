"use strict";

/**
 * Text rules shared by the WORD and CHARACTER engines.
 *
 * All rules are opt-in, so existing callers keep their current behaviour.
 * The exam dispatcher turns them on per exam.
 */

const ALLOWED_FORMS = new Set(["NFC", "NFD", "NFKC", "NFKD"]);

// ZWSP, ZWNJ, ZWJ, word joiner, BOM. None of these is a key press.
const ZERO_WIDTH_PATTERN = /[\u200B\u200C\u200D\u2060\uFEFF]/gu;

// Typographic characters a candidate cannot type on an exam keyboard.
const PUNCTUATION_VARIANTS = Object.freeze([
  [/[\u2018\u2019\u201A\u201B\u2032]/gu, "'"],
  [/[\u201C\u201D\u201E\u201F\u2033]/gu, '"'],
  [/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/gu, "-"],
  [/\u2026/gu, "..."],
  [/[\u00A0\u2007\u202F]/gu, " "],
]);

// The same letter can be stored in an old (sequence) or new (single code point)
// form depending on the keyboard / IME. Both must compare as equal. This runs
// before zero-width characters are removed, because the old forms use ZWJ.
const EQUIVALENT_SEQUENCES = Object.freeze([
  // Malayalam chillu letters
  [/\u0D23\u0D4D\u200D/gu, "\u0D7A"],
  [/\u0D28\u0D4D\u200D/gu, "\u0D7B"],
  [/\u0D30\u0D4D\u200D/gu, "\u0D7C"],
  [/\u0D32\u0D4D\u200D/gu, "\u0D7D"],
  [/\u0D33\u0D4D\u200D/gu, "\u0D7E"],
  [/\u0D15\u0D4D\u200D/gu, "\u0D7F"],
  // Bengali / Assamese khanda ta
  [/\u09A4\u09CD\u200D/gu, "\u09CE"],
]);

// Arabic code points that some Urdu keyboards produce for Urdu letters.
const URDU_VARIANTS = Object.freeze([
  [/[\u064A\u0649]/gu, "\u06CC"],
  [/\u0643/gu, "\u06A9"],
]);

function applyTextRules(text, options = {}) {
  let value = String(text ?? "");

  for (const [pattern, replacement] of EQUIVALENT_SEQUENCES) {
    value = value.replace(pattern, replacement);
  }

  if (options.locale === "ur") {
    for (const [pattern, replacement] of URDU_VARIANTS) {
      value = value.replace(pattern, replacement);
    }
  }

  if (options.ignoreZeroWidth === true) {
    value = value.replace(ZERO_WIDTH_PATTERN, "");
  }

  if (options.normalizePunctuationVariants === true) {
    for (const [pattern, replacement] of PUNCTUATION_VARIANTS) {
      value = value.replace(pattern, replacement);
    }
  }

  const form = ALLOWED_FORMS.has(options.unicodeNormalization)
    ? options.unicodeNormalization
    : "NFC";

  return value.normalize(form);
}

export { ALLOWED_FORMS, ZERO_WIDTH_PATTERN, applyTextRules };
