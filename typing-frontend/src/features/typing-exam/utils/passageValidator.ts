/**
 * passageValidator.ts  (React + TypeScript)
 *
 * Put it at  features/typing/utils/passageValidator.ts
 * The modal import  "../utils/passageValidator"  works as is.
 *
 *   validatePassage({ title, text, difficulty }, { language, script? })
 *
 * `language` (and optional `script`) always come from the exam, never from the user.
 * Script names are matched without caring about case.
 */

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"] as const;
export type PassageDifficulty = (typeof DIFFICULTIES)[number];

export type PassageIssueCode =
  | "UNSUPPORTED_LANGUAGE"
  | "UNSUPPORTED_SCRIPT"
  | "TITLE_LENGTH"
  | "BAD_DIFFICULTY"
  | "EMPTY"
  | "CONTROL_CHARS"
  | "BROKEN_ENCODING"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "WORD_TOO_LONG"
  | "TOO_REPETITIVE"
  | "NO_LETTERS"
  | "LEGACY_FONT_TEXT"
  | "LANGUAGE_MISMATCH"
  | "STRAY_CHARACTERS"
  | "REPEATED_PUNCTUATION"
  | "EXTRA_SPACES";

export interface TextPosition {
  line: number;
  col: number;
}

export interface PassageIssue {
  field: "title" | "text" | "difficulty" | "language";
  code: PassageIssueCode;
  message: string;
  position?: TextPosition;
}

export interface PassageInput {
  title: string;
  text: string;
  difficulty: string;
}

/** Taken from the exam (textMetadata), never from the user. */
export interface PassageTarget {
  language: string;
  script?: string;
  scripts?: string[];
}

export interface PassageLimits {
  titleMin: number;
  titleMax: number;
  minChars: number;
  maxChars: number;
  minWords: number;
  maxWords: number;
  maxWordLength: number;
  minScriptRatio: number;
  minUniqueWordRatio: number;
}

export interface CleanedPassage {
  title: string;
  text: string;
  difficulty: PassageDifficulty;
}

export interface PassageValidationResult {
  ok: boolean;
  errors: PassageIssue[];
  warnings: PassageIssue[];
  cleaned?: CleanedPassage;
  stats?: { chars: number; words: number; letters: number };
}

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

export const PASSAGE_LIMITS: Readonly<PassageLimits> = Object.freeze({
  titleMin: 3,
  titleMax: 120,
  minChars: 200,
  maxChars: 20000,
  minWords: 40,
  maxWords: 3000,
  maxWordLength: 60, // longer "words" are almost always pasted junk
  minScriptRatio: 0.98, // letters in the expected script / all letters
  minUniqueWordRatio: 0.2, // blocks "aaa aaa aaa ..." spam
});

interface LanguageInfo {
  label: string;
  script: string;
  extraScripts?: string[];
}

/** English plus the 22 Eighth Schedule languages: label and default script. */
export const PASSAGE_LANGUAGES: Readonly<Record<string, LanguageInfo>> =
  Object.freeze({
    english: { label: "English", script: "Latin" },
    assamese: { label: "Assamese", script: "Bengali" },
    bengali: { label: "Bengali", script: "Bengali" },
    bodo: { label: "Bodo", script: "Devanagari" },
    dogri: { label: "Dogri", script: "Devanagari" },
    gujarati: { label: "Gujarati", script: "Gujarati" },
    hindi: { label: "Hindi", script: "Devanagari" },
    kannada: { label: "Kannada", script: "Kannada" },
    kashmiri: { label: "Kashmiri", script: "Perso-Arabic" },
    konkani: { label: "Konkani", script: "Devanagari" },
    maithili: { label: "Maithili", script: "Devanagari" },
    malayalam: { label: "Malayalam", script: "Malayalam" },
    manipuri: { label: "Manipuri (Meitei)", script: "Meetei Mayek" },
    marathi: { label: "Marathi", script: "Devanagari" },
    nepali: { label: "Nepali", script: "Devanagari" },
    odia: { label: "Odia", script: "Odia" },
    punjabi: { label: "Punjabi", script: "Gurmukhi" },
    sanskrit: { label: "Sanskrit", script: "Devanagari" },
    santali: { label: "Santali", script: "Ol Chiki" },
    sindhi: { label: "Sindhi", script: "Perso-Arabic" },
    tamil: { label: "Tamil", script: "Tamil" },
    telugu: { label: "Telugu", script: "Telugu" },
    urdu: { label: "Urdu", script: "Perso-Arabic" },
    bilingual: {
      label: "Bilingual",
      script: "Latin",
      extraScripts: ["Devanagari"],
    },
  });

/** Normalized script key -> Unicode Script_Extensions regex. */
const SCRIPT_REGEX: Readonly<Record<string, RegExp>> = {
  LATIN: /\p{Script_Extensions=Latin}/u,
  DEVANAGARI: /\p{Script_Extensions=Devanagari}/u,
  BENGALI: /\p{Script_Extensions=Bengali}/u, // also covers Assamese letters
  BENGALIASSAMESE: /\p{Script_Extensions=Bengali}/u,
  GUJARATI: /\p{Script_Extensions=Gujarati}/u,
  GURMUKHI: /\p{Script_Extensions=Gurmukhi}/u,
  KANNADA: /\p{Script_Extensions=Kannada}/u,
  MALAYALAM: /\p{Script_Extensions=Malayalam}/u,
  ODIA: /\p{Script_Extensions=Oriya}/u,
  ORIYA: /\p{Script_Extensions=Oriya}/u,
  TAMIL: /\p{Script_Extensions=Tamil}/u,
  TELUGU: /\p{Script_Extensions=Telugu}/u,
  PERSOARABIC: /\p{Script_Extensions=Arabic}/u,
  ARABIC: /\p{Script_Extensions=Arabic}/u,
  MEETEIMAYEK: /\p{Script_Extensions=Meetei_Mayek}/u,
  OLCHIKI: /\p{Script_Extensions=Ol_Chiki}/u,
};

const scriptKey = (name: string | undefined | null): string =>
  String(name ?? "")
    .toUpperCase()
    .replace(/[\s_-]+/g, "");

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
export function normalizePassageText(raw: string = ""): string {
  return String(raw)
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\u00A0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Script names allowed for this exam, or null if the language is unknown. */
export function resolveAllowedScripts(
  target: Partial<PassageTarget>,
): string[] | null {
  if (target.scripts?.length) return target.scripts;
  const lang = PASSAGE_LANGUAGES[String(target.language ?? "").toLowerCase()];
  if (!lang) return null;
  return [target.script || lang.script, ...(lang.extraScripts ?? [])];
}

function positionOf(text: string, index: number): TextPosition {
  const before = text.slice(0, index);
  const line = before.split("\n").length;
  const col = index - (before.lastIndexOf("\n") + 1) + 1;
  return { line, col };
}

const issue = (
  field: PassageIssue["field"],
  code: PassageIssueCode,
  message: string,
  position?: TextPosition,
): PassageIssue =>
  position ? { field, code, message, position } : { field, code, message };

const isDifficulty = (value: string): value is PassageDifficulty =>
  (DIFFICULTIES as readonly string[]).includes(value);

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

export function validatePassage(
  input: PassageInput,
  target: PassageTarget,
  limits: PassageLimits = PASSAGE_LIMITS,
): PassageValidationResult {
  const errors: PassageIssue[] = [];
  const warnings: PassageIssue[] = [];

  const title = String(input?.title ?? "").trim();
  const text = normalizePassageText(input?.text);

  /* ---- target language (always from the exam) ---- */
  const allowed = resolveAllowedScripts(target ?? {});
  if (!allowed) {
    return {
      ok: false,
      warnings,
      errors: [
        issue(
          "language",
          "UNSUPPORTED_LANGUAGE",
          `Unsupported language "${target?.language}"`,
        ),
      ],
    };
  }
  const regexes = allowed.map((s) => SCRIPT_REGEX[scriptKey(s)]);
  if (regexes.some((r) => !r)) {
    return {
      ok: false,
      warnings,
      errors: [
        issue(
          "language",
          "UNSUPPORTED_SCRIPT",
          `No validation rule for script "${allowed.join(", ")}"`,
        ),
      ],
    };
  }
  const matchesScript = (ch: string) => regexes.some((r) => r.test(ch));
  const label = PASSAGE_LANGUAGES[target.language.toLowerCase()].label;
  const allowsLatin = allowed.some((s) => scriptKey(s) === "LATIN");

  /* ---- title and difficulty ---- */
  if (title.length < limits.titleMin || title.length > limits.titleMax) {
    errors.push(
      issue(
        "title",
        "TITLE_LENGTH",
        `Title must be ${limits.titleMin} to ${limits.titleMax} characters`,
      ),
    );
  }
  const difficultyOk = isDifficulty(String(input?.difficulty));
  if (!difficultyOk) {
    errors.push(
      issue(
        "difficulty",
        "BAD_DIFFICULTY",
        `Difficulty must be one of ${DIFFICULTIES.join(", ")}`,
      ),
    );
  }

  /* ---- text basics ---- */
  if (!text) {
    errors.push(issue("text", "EMPTY", "Text is required"));
    return { ok: false, errors, warnings };
  }

  if (CONTROL.test(text)) {
    errors.push(
      issue(
        "text",
        "CONTROL_CHARS",
        "Text contains hidden or control characters. Paste it as plain text.",
      ),
    );
  }
  if (text.includes("\uFFFD")) {
    errors.push(
      issue(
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
      issue(
        "text",
        "TOO_SHORT",
        `Text is too short. Minimum is ${limits.minWords} words.`,
      ),
    );
  }
  if (text.length > limits.maxChars || wordCount > limits.maxWords) {
    errors.push(
      issue(
        "text",
        "TOO_LONG",
        `Text is too long. Maximum is ${limits.maxWords} words.`,
      ),
    );
  }
  if (words.some((w) => w.length > limits.maxWordLength)) {
    errors.push(
      issue(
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
        issue(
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
  const foreign = new Map<string, number>(); // char -> count

  let index = 0;
  for (const ch of text) {
    if (LETTER_OR_MARK.test(ch)) {
      letters++;
      if (matchesScript(ch)) {
        matching++;
      } else {
        foreign.set(ch, (foreign.get(ch) ?? 0) + 1);
        if (firstForeignIndex < 0) firstForeignIndex = index;
      }
    } else if (NON_ASCII_DIGIT.test(ch) && !matchesScript(ch)) {
      // Digits of another script, for example Arabic-Indic digits in a Marathi passage
      foreign.set(ch, (foreign.get(ch) ?? 0) + 1);
      if (firstForeignIndex < 0) firstForeignIndex = index;
    }
    index += ch.length;
  }

  if (letters === 0) {
    errors.push(issue("text", "NO_LETTERS", `Text has no ${label} letters`));
  } else {
    const ratio = matching / letters;
    const sample = [...foreign.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([c]) => c)
      .join(" ");
    const position =
      firstForeignIndex >= 0 ? positionOf(text, firstForeignIndex) : undefined;

    // Legacy-font text (Kruti Dev, DevLys ...) looks like random Latin letters
    const latinCount = (text.match(/[A-Za-z]/g) ?? []).length;
    const looksLegacy = !allowsLatin && latinCount / letters > 0.2;

    if (looksLegacy) {
      errors.push(
        issue(
          "text",
          "LEGACY_FONT_TEXT",
          "This looks like legacy-font text (for example Kruti Dev). Convert it to Unicode first.",
        ),
      );
    } else if (ratio < limits.minScriptRatio) {
      errors.push(
        issue(
          "text",
          "LANGUAGE_MISMATCH",
          `Text is not ${label}. Only ${(ratio * 100).toFixed(1)}% of letters match the expected script. Unexpected characters: ${sample}`,
          position,
        ),
      );
    } else if (foreign.size) {
      errors.push(
        issue(
          "text",
          "STRAY_CHARACTERS",
          `Remove these characters: ${sample}` +
            (position
              ? ` (first one at line ${position.line}, column ${position.col})`
              : ""),
          position,
        ),
      );
    }
  }

  /* ---- soft warnings (do not block saving) ---- */
  if (/([,;:!?।])\1+/u.test(text)) {
    warnings.push(
      issue(
        "text",
        "REPEATED_PUNCTUATION",
        "Text has repeated punctuation marks. Check it once.",
      ),
    );
  }
  if (/ {2,}/.test(String(input?.text ?? ""))) {
    warnings.push(
      issue("text", "EXTRA_SPACES", "Extra spaces were removed automatically."),
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    cleaned: difficultyOk
      ? { title, text, difficulty: input.difficulty as PassageDifficulty }
      : undefined,
    stats: { chars: text.length, words: wordCount, letters },
  };
}
