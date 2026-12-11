const POLICY_STATUS = Object.freeze({
  VERIFIED: "VERIFIED",
  PARTIALLY_VERIFIED: "PARTIALLY_VERIFIED",
  UNVERIFIED: "UNVERIFIED",
});

const EXAM_TYPES = Object.freeze({
  WORD: "WORD",
  CHARACTER: "CHARACTER",
  HYBRID: "HYBRID",
});

const EXAM_STATUS = Object.freeze({
  DRAFT: "DRAFT",
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
});

export { POLICY_STATUS, EXAM_TYPES, EXAM_STATUS };

/**
 * Supported typing languages: English plus the 22 languages of the
 * Eighth Schedule of the Constitution of India.
 *
 * `script` is the default script shown to the admin. A language can be
 * written in more than one script (Kashmiri, Sindhi, Manipuri, Maithili),
 * so the exam's textMetadata.script can be changed freely.
 * `rtl` marks right-to-left scripts, for the typing UI.
 */
export const LANGUAGE_META = {
  english: { code: "en", label: "English", script: "Latin", rtl: false },
  assamese: {
    code: "as",
    label: "Assamese",
    script: "Bengali-Assamese",
    rtl: false,
  },
  bengali: { code: "bn", label: "Bengali", script: "Bengali", rtl: false },
  bodo: { code: "brx", label: "Bodo", script: "Devanagari", rtl: false },
  dogri: { code: "doi", label: "Dogri", script: "Devanagari", rtl: false },
  gujarati: { code: "gu", label: "Gujarati", script: "Gujarati", rtl: false },
  hindi: { code: "hi", label: "Hindi", script: "Devanagari", rtl: false },
  kannada: { code: "kn", label: "Kannada", script: "Kannada", rtl: false },
  kashmiri: {
    code: "ks",
    label: "Kashmiri",
    script: "Perso-Arabic",
    rtl: true,
  },
  konkani: { code: "kok", label: "Konkani", script: "Devanagari", rtl: false },
  maithili: {
    code: "mai",
    label: "Maithili",
    script: "Devanagari",
    rtl: false,
  },
  malayalam: {
    code: "ml",
    label: "Malayalam",
    script: "Malayalam",
    rtl: false,
  },
  manipuri: {
    code: "mni",
    label: "Manipuri (Meitei)",
    script: "Meetei Mayek",
    rtl: false,
  },
  marathi: { code: "mr", label: "Marathi", script: "Devanagari", rtl: false },
  nepali: { code: "ne", label: "Nepali", script: "Devanagari", rtl: false },
  odia: { code: "or", label: "Odia", script: "Odia", rtl: false },
  punjabi: { code: "pa", label: "Punjabi", script: "Gurmukhi", rtl: false },
  sanskrit: { code: "sa", label: "Sanskrit", script: "Devanagari", rtl: false },
  santali: { code: "sat", label: "Santali", script: "Ol Chiki", rtl: false },
  sindhi: { code: "sd", label: "Sindhi", script: "Perso-Arabic", rtl: true },
  tamil: { code: "ta", label: "Tamil", script: "Tamil", rtl: false },
  telugu: { code: "te", label: "Telugu", script: "Telugu", rtl: false },
  urdu: { code: "ur", label: "Urdu", script: "Perso-Arabic", rtl: true },
};

// Used by the validators. Lowercase names, same as the stored language.
export const LANGUAGES = Object.keys(LANGUAGE_META);

// Every language except English.
export const INDIAN_LANGUAGES = LANGUAGES.filter((l) => l !== "english");

export const INPUT_METHODS = [
  "DIRECT",
  "INSCRIPT",
  "REMINGTON",
  "PHONETIC",
  "TRANSLITERATION",
  "LEGACY_FONT",
  "IME",
  "ONSCREEN",
];

export const KEYBOARD_LAYOUTS = {
  QWERTY: {
    label: "English QWERTY",
    inputMethod: "DIRECT",
    languages: ["english"],
  },
  // InScript is defined for all 22 scheduled languages.
  INSCRIPT: {
    label: "InScript",
    inputMethod: "INSCRIPT",
    languages: INDIAN_LANGUAGES,
  },
  REMINGTON_GAIL: {
    label: "Remington GAIL",
    inputMethod: "REMINGTON",
    languages: ["hindi", "marathi"],
  },
  REMINGTON_CBI: {
    label: "Remington CBI",
    inputMethod: "REMINGTON",
    languages: ["hindi"],
  },
  KRUTI_DEV: {
    label: "Kruti Dev",
    inputMethod: "LEGACY_FONT",
    languages: ["hindi"],
    legacy: true,
  },
  DEVLYS: {
    label: "DevLys",
    inputMethod: "LEGACY_FONT",
    languages: ["hindi"],
    legacy: true,
  },
  BENGALI_PROBHAT: {
    label: "Bengali Probhat",
    inputMethod: "DIRECT",
    languages: ["bengali"],
  },
  BENGALI_UNIJOY: {
    label: "Bengali UniJoy",
    inputMethod: "DIRECT",
    languages: ["bengali"],
  },
  TAMIL99: { label: "Tamil99", inputMethod: "DIRECT", languages: ["tamil"] },
  TAMIL_TYPEWRITER: {
    label: "Tamil Typewriter",
    inputMethod: "REMINGTON",
    languages: ["tamil"],
  },
  KANNADA_KGP: {
    label: "Kannada KGP / KaGaPa",
    inputMethod: "DIRECT",
    languages: ["kannada"],
  },
  MALAYALAM_MOZHI: {
    label: "Malayalam Mozhi",
    inputMethod: "TRANSLITERATION",
    languages: ["malayalam"],
  },
  MALAYALAM_SWANALEKHA: {
    label: "Malayalam Swanalekha",
    inputMethod: "TRANSLITERATION",
    languages: ["malayalam"],
  },
  PUNJABI_JHELUM: {
    label: "Punjabi Jhelum",
    inputMethod: "DIRECT",
    languages: ["punjabi"],
  },
  TELUGU_APPLE: {
    label: "Telugu Apple",
    inputMethod: "DIRECT",
    languages: ["telugu"],
  },
  TELUGU_POTHANA: {
    label: "Telugu Pothana",
    inputMethod: "DIRECT",
    languages: ["telugu"],
  },
  ITRANS: {
    label: "ITRANS",
    inputMethod: "TRANSLITERATION",
    languages: INDIAN_LANGUAGES,
  },
  PHONETIC: {
    label: "Phonetic",
    inputMethod: "PHONETIC",
    languages: INDIAN_LANGUAGES,
  },
  URDU_STANDARD: {
    label: "Urdu Keyboard",
    inputMethod: "DIRECT",
    languages: ["urdu"],
  },
  NEPALI_DEVANAGARI: {
    label: "Nepali Devanagari",
    inputMethod: "DIRECT",
    languages: ["nepali"],
  },
  MEETEI_MAYEK: {
    label: "Meetei Mayek",
    inputMethod: "DIRECT",
    languages: ["manipuri"],
  },
  KASHMIRI: {
    label: "Kashmiri Keyboard",
    inputMethod: "DIRECT",
    languages: ["kashmiri"],
  },
  OL_CHIKI: {
    label: "Ol Chiki",
    inputMethod: "DIRECT",
    languages: ["santali"],
  },
};

// Used by the exam model and the validators (enum of allowed layout codes).
export const KEYBOARD_LAYOUT_CODES = Object.keys(KEYBOARD_LAYOUTS);

// Fallback when an exam has no keyboardLayouts configured.
export const DEFAULT_LAYOUTS_BY_LANGUAGE = {
  english: ["QWERTY"],
  assamese: ["INSCRIPT"],
  bengali: ["INSCRIPT", "BENGALI_PROBHAT"],
  bodo: ["INSCRIPT"],
  dogri: ["INSCRIPT"],
  gujarati: ["INSCRIPT"],
  hindi: ["INSCRIPT", "REMINGTON_GAIL"],
  kannada: ["INSCRIPT", "KANNADA_KGP"],
  kashmiri: ["KASHMIRI"],
  konkani: ["INSCRIPT"],
  maithili: ["INSCRIPT"],
  malayalam: ["INSCRIPT", "MALAYALAM_MOZHI"],
  manipuri: ["MEETEI_MAYEK"],
  marathi: ["INSCRIPT", "REMINGTON_GAIL"],
  nepali: ["NEPALI_DEVANAGARI", "INSCRIPT"],
  odia: ["INSCRIPT"],
  punjabi: ["INSCRIPT", "PUNJABI_JHELUM"],
  sanskrit: ["INSCRIPT"],
  santali: ["OL_CHIKI"],
  sindhi: ["INSCRIPT"],
  tamil: ["TAMIL99", "INSCRIPT"],
  telugu: ["INSCRIPT", "TELUGU_POTHANA"],
  urdu: ["URDU_STANDARD"],
  bilingual: ["QWERTY", "INSCRIPT"],
};

export function getDefaultLayouts(language) {
  return DEFAULT_LAYOUTS_BY_LANGUAGE[language] ?? ["QWERTY"];
}

// Layouts an exam can use: its own list, or the language default.
export function resolveLayouts(exam) {
  return exam.textMetadata?.keyboardLayouts?.length
    ? exam.textMetadata.keyboardLayouts
    : getDefaultLayouts(exam.textMetadata?.language);
}

// ======================================================
// Mistake rules (editable per exam in TypingExam.mistakeRules)
// ======================================================

export const MISTAKE_SEVERITIES = ["FULL", "HALF", "IGNORE"];

// Every mistake category and its severity when the exam does not set one.
export const DEFAULT_MISTAKE_SEVERITY = Object.freeze({
  SPELLING: "FULL", // wrong letter, matra or word
  DIACRITIC: "FULL", // same letters, wrong matra / nukta / halant / accent mark
  OMISSION: "FULL", // word skipped
  ADDITION: "FULL", // extra word
  REPETITION: "FULL", // word typed twice
  INCOMPLETE_WORD: "FULL", // only the start of a word
  NUMBER: "FULL", // wrong or missing figures
  SYMBOL: "FULL", // % & @ # ₹ + = / etc.
  SPACING: "HALF",
  CAPITALISATION: "HALF",
  PUNCTUATION: "HALF", // , . ; : ! ? । quotes, brackets, dashes
  TRANSPOSITION: "HALF", // two words swapped
});

export const SPEED_BASES = ["ACTUAL_WORDS", "STANDARD_WORDS"];
export const ERROR_BASES = ["TYPED_WORDS", "PASSAGE_WORDS"];

export const DEFAULT_MISTAKE_RULES = Object.freeze({
  enabled: true,
  halfMistakeEnabled: true, // false: every HALF counts as FULL
  halfMistakeWeight: 0.5,
  // Words removed from the typed words for one full mistake (net speed).
  penaltyWordsPerMistake: 1,
  // Mistakes up to this % of typed words carry no penalty.
  freeErrorPercentage: 0,
  // STANDARD_WORDS: keystrokes / keystrokeRules.keystrokesPerWord
  speedBasis: "ACTUAL_WORDS",
  errorBase: "TYPED_WORDS",
  // Mistake records kept in the result. Counts stay exact beyond this limit.
  maxRecords: 500,
});

export const MISTAKE_CATEGORIES = Object.freeze(
  Object.keys(DEFAULT_MISTAKE_SEVERITY),
);

// Ready-made rule sets. An exam picks one with `preset` and may still override
// single fields next to it.
export const MISTAKE_PRESETS = Object.freeze({
  // No half mistakes: everything that would be HALF counts as a full mistake.
  ALL_FULL: Object.freeze({ halfMistakeEnabled: false }),
  // Only wrong / missing / extra words count. Formatting differences are ignored.
  WORDS_ONLY: Object.freeze({
    severity: Object.freeze({
      SPACING: "IGNORE",
      CAPITALISATION: "IGNORE",
      PUNCTUATION: "IGNORE",
      SYMBOL: "IGNORE",
      TRANSPOSITION: "FULL",
    }),
  }),
});

export const MISTAKE_PRESET_NAMES = Object.freeze(Object.keys(MISTAKE_PRESETS));
