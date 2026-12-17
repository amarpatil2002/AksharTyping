import { LANGUAGE_META } from "../config/constants.js"; // adjust path

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];

export const PASSAGE_LIMITS = Object.freeze({
  titleMin: 3,
  titleMax: 120,
  minChars: 200,
  maxChars: 20000,
  minWords: 40,
  maxWords: 3000,
  maxWordLength: 60, // longer "words" are almost always pasted junk
  minScriptRatio: 0.98, // letters in expected script / all letters
  minUniqueWordRatio: 0.2, // blocks "aaa aaa aaa ..." spam
});

/**
 * LANGUAGE_META.script value -> Unicode Script_Extensions name.
 * Script_Extensions lets shared marks (nukta, accent marks) count as valid.
 */
const SCRIPT_REGEX = {
  Latin: /\p{Script_Extensions=Latin}/u,
  Devanagari: /\p{Script_Extensions=Devanagari}/u,
  Bengali: /\p{Script_Extensions=Bengali}/u,
  "Bengali-Assamese": /\p{Script_Extensions=Bengali}/u,
  Gujarati: /\p{Script_Extensions=Gujarati}/u,
  Gurmukhi: /\p{Script_Extensions=Gurmukhi}/u,
  Kannada: /\p{Script_Extensions=Kannada}/u,
  Malayalam: /\p{Script_Extensions=Malayalam}/u,
  Odia: /\p{Script_Extensions=Oriya}/u,
  Tamil: /\p{Script_Extensions=Tamil}/u,
  Telugu: /\p{Script_Extensions=Telugu}/u,
  "Perso-Arabic": /\p{Script_Extensions=Arabic}/u,
  "Meetei Mayek": /\p{Script_Extensions=Meetei_Mayek}/u,
  "Ol Chiki": /\p{Script_Extensions=Ol_Chiki}/u,
};

const LETTER_OR_MARK = /[\p{L}\p{M}]/u;
const NON_ASCII_DIGIT = /(?![0-9])\p{Nd}/u;
// Control and direction characters. ZWJ (200D) and ZWNJ (200C) are allowed
// because Indic conjuncts and Persian text need them.
const CONTROL =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Clean text before validating and saving. */
export function normalizePassageText(raw = "") {
  return String(raw)
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\u00A0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Which scripts are allowed for this exam. Returns null if unsupported. */
export function resolveAllowedScripts(target) {
  if (target.scripts?.length) return target.scripts;
  if (target.language === "bilingual") return ["Latin", "Devanagari"];
  const meta = LANGUAGE_META[target.language];
  if (!meta) return null;
  return [target.script || meta.script];
}

function positionOf(text, index) {
  const before = text.slice(0, index);
  const line = before.split("\n").length;
  const col = index - (before.lastIndexOf("\n") + 1) + 1;
  return { line, col };
}

const err = (field, code, message, extra) => ({
  field,
  code,
  message,
  ...extra,
});

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

/**
 * @param {{title:string, text:string, difficulty:string}} input  from the user
 * @param {{language:string, script?:string, scripts?:string[]}} target  from the exam
 * @returns {{ok:boolean, errors:object[], warnings:object[], cleaned?:object, stats?:object}}
 */
export function validatePassage(input, target, limits = PASSAGE_LIMITS) {
  const errors = [];
  const warnings = [];

  const title = String(input?.title ?? "").trim();
  const text = normalizePassageText(input?.text);

  /* ---- target language (always from the exam) ---- */
  const allowed = resolveAllowedScripts(target ?? {});
  if (!allowed) {
    return {
      ok: false,
      warnings,
      errors: [
        err(
          "language",
          "UNSUPPORTED_LANGUAGE",
          `Unsupported language "${target?.language}"`,
        ),
      ],
    };
  }
  const regexes = allowed.map((s) => SCRIPT_REGEX[s]);
  if (regexes.some((r) => !r)) {
    return {
      ok: false,
      warnings,
      errors: [
        err(
          "language",
          "UNSUPPORTED_SCRIPT",
          `No validation rule for script "${allowed.join(", ")}"`,
        ),
      ],
    };
  }
  const matchesScript = (ch) => regexes.some((r) => r.test(ch));
  const label = LANGUAGE_META[target.language]?.label ?? "Bilingual";
  const allowsLatin = allowed.includes("Latin");

  /* ---- title and difficulty ---- */
  if (title.length < limits.titleMin || title.length > limits.titleMax) {
    errors.push(
      err(
        "title",
        "TITLE_LENGTH",
        `Title must be ${limits.titleMin} to ${limits.titleMax} characters`,
      ),
    );
  }
  if (!DIFFICULTIES.includes(input?.difficulty)) {
    errors.push(
      err(
        "difficulty",
        "BAD_DIFFICULTY",
        `Difficulty must be one of ${DIFFICULTIES.join(", ")}`,
      ),
    );
  }

  /* ---- text basics ---- */
  if (!text) {
    errors.push(err("text", "EMPTY", "Text is required"));
    return { ok: false, errors, warnings };
  }

  if (CONTROL.test(text)) {
    errors.push(
      err(
        "text",
        "CONTROL_CHARS",
        "Text contains hidden or control characters. Paste it as plain text.",
      ),
    );
  }
  if (text.includes("\uFFFD")) {
    errors.push(
      err(
        "text",
        "BROKEN_ENCODING",
        "Text has broken characters (�). Copy it again as Unicode.",
      ),
    );
  }

  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (text.length < limits.minChars || wordCount < limits.minWords) {
    errors.push(
      err(
        "text",
        "TOO_SHORT",
        `Text is too short. Minimum is ${limits.minWords} words.`,
      ),
    );
  }
  if (text.length > limits.maxChars || wordCount > limits.maxWords) {
    errors.push(
      err(
        "text",
        "TOO_LONG",
        `Text is too long. Maximum is ${limits.maxWords} words.`,
      ),
    );
  }
  if (words.some((w) => w.length > limits.maxWordLength)) {
    errors.push(
      err(
        "text",
        "WORD_TOO_LONG",
        `A word is longer than ${limits.maxWordLength} characters. Check for missing spaces.`,
      ),
    );
  }
  if (wordCount >= 10) {
    const unique = new Set(words.map((w) => w.toLowerCase())).size;
    if (unique / wordCount < limits.minUniqueWordRatio) {
      errors.push(
        err(
          "text",
          "TOO_REPETITIVE",
          "Text repeats the same words too much. Use a real passage.",
        ),
      );
    }
  }

  /* ---- script check ---- */
  let letters = 0;
  let matching = 0;
  let firstForeignIndex = -1;
  const foreign = new Map(); // char -> count

  let i = 0;
  for (const ch of text) {
    if (LETTER_OR_MARK.test(ch)) {
      letters++;
      if (matchesScript(ch)) {
        matching++;
      } else {
        foreign.set(ch, (foreign.get(ch) || 0) + 1);
        if (firstForeignIndex < 0) firstForeignIndex = i;
      }
    } else if (NON_ASCII_DIGIT.test(ch) && !matchesScript(ch)) {
      // Digits of a different script, for example Arabic-Indic digits in a Marathi passage
      foreign.set(ch, (foreign.get(ch) || 0) + 1);
      if (firstForeignIndex < 0) firstForeignIndex = i;
    }
    i += ch.length;
  }

  if (letters === 0) {
    errors.push(err("text", "NO_LETTERS", `Text has no ${label} letters`));
  } else {
    const ratio = matching / letters;
    const sample = [...foreign.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([c]) => c)
      .join(" ");
    const where =
      firstForeignIndex >= 0 ? positionOf(text, firstForeignIndex) : undefined;

    // Legacy-font text (Kruti Dev, DevLys ...) looks like random Latin letters
    const latinCount = (text.match(/[A-Za-z]/g) || []).length;
    const looksLegacy = !allowsLatin && latinCount / letters > 0.2;

    if (looksLegacy) {
      errors.push(
        err(
          "text",
          "LEGACY_FONT_TEXT",
          "This looks like legacy-font text (for example Kruti Dev). Convert it to Unicode first.",
        ),
      );
    } else if (ratio < limits.minScriptRatio) {
      errors.push(
        err(
          "text",
          "LANGUAGE_MISMATCH",
          `Text is not ${label}. Only ${(ratio * 100).toFixed(1)}% of letters match the expected script. Unexpected characters: ${sample}`,
          { position: where },
        ),
      );
    } else if (foreign.size) {
      errors.push(
        err(
          "text",
          "STRAY_CHARACTERS",
          `Remove these characters: ${sample}` +
            (where
              ? ` (first one at line ${where.line}, column ${where.col})`
              : ""),
          { position: where },
        ),
      );
    }
  }

  /* ---- soft warnings (do not block saving) ---- */
  if (/(\s)\1{0}[,.;:!?।]{2,}/u.test(text)) {
    warnings.push(
      err(
        "text",
        "REPEATED_PUNCTUATION",
        "Text has repeated punctuation marks. Check it once.",
      ),
    );
  }
  if (/ {2,}/.test(String(input?.text ?? ""))) {
    warnings.push(
      err("text", "EXTRA_SPACES", "Extra spaces were removed automatically."),
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    cleaned: { title, text, difficulty: input?.difficulty },
    stats: { chars: text.length, words: wordCount, letters },
  };
}
