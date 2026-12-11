import mongoose from "mongoose";
import {
  KEYBOARD_LAYOUT_CODES,
  DEFAULT_MISTAKE_SEVERITY,
  MISTAKE_SEVERITIES,
  SPEED_BASES,
  ERROR_BASES,
  MISTAKE_PRESET_NAMES,
} from "../config/constants.js";

const textMetadataSchema = new mongoose.Schema(
  {
    language: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 20,
    },

    script: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    inputMethod: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 50,
    },

    // Layouts this exam allows. Every passage in the exam uses these.
    keyboardLayouts: {
      type: [{ type: String, enum: KEYBOARD_LAYOUT_CODES }],
      default: [],
    },

    unicodeNormalization: {
      type: String,
      enum: ["NFC", "NFD", "NFKC", "NFKD"],
      required: true,
      default: "NFC",
    },

    font: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },
  },
  { _id: false },
);

const keystrokeRulesSchema = new mongoose.Schema(
  {
    // CODE_POINT: every Unicode character is one keystroke (halant counts)
    // GRAPHEME: every visible unit is one keystroke (क्ष = 1)
    unit: {
      type: String,
      enum: ["CODE_POINT", "GRAPHEME"],
      default: "CODE_POINT",
    },

    countSpaces: { type: Boolean, default: true },
    countEnter: { type: Boolean, default: true },
    countDigits: { type: Boolean, default: true },
    countPunctuation: { type: Boolean, default: true },

    // ZWJ, ZWNJ and BOM are not key presses
    ignoreZeroWidth: { type: Boolean, default: true },

    // Standard word size, used to show "standard words"
    keystrokesPerWord: { type: Number, default: 5, min: 1, max: 20 },

    // true: Shift + key counts as 2 (built-in rules: QWERTY and INSCRIPT).
    countShift: { type: Boolean, default: false },

    // Exact press counts for any layout, e.g.
    // { layout: "REMINGTON_GAIL", sequence: "क्ष", presses: 2 }
    keyCosts: {
      type: [
        {
          _id: false,
          layout: { type: String, enum: KEYBOARD_LAYOUT_CODES, required: true },
          sequence: { type: String, required: true, maxlength: 10 },
          presses: { type: Number, required: true, min: 0, max: 10 },
        },
      ],
      default: [],
    },
  },
  { _id: false },
);

// Per-exam overrides for how typed text is compared with the passage.
// A field left unset falls back to the engine default for the exam's script:
// capital letters count as mistakes for Latin script and not for other scripts.
const countingRulesSchema = new mongoose.Schema(
  {
    caseSensitive: { type: Boolean },
    punctuationSensitive: { type: Boolean },
    whitespaceSensitive: { type: Boolean },

    // Treat curly quotes, long dashes and non-breaking spaces as their plain
    // keyboard equivalents.
    normalizePunctuationVariants: { type: Boolean },

  },
  { _id: false },
);

// One field per mistake category: FULL, HALF or IGNORE.
const severitySchema = new mongoose.Schema(
  Object.fromEntries(
    Object.keys(DEFAULT_MISTAKE_SEVERITY).map((category) => [
      category,
      { type: String, enum: MISTAKE_SEVERITIES },
    ]),
  ),
  { _id: false },
);

// A field left unset uses DEFAULT_MISTAKE_RULES in config/constants.js.
const mistakeRulesSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean },
    halfMistakeEnabled: { type: Boolean },
    halfMistakeWeight: { type: Number, min: 0, max: 1 },
    severity: { type: severitySchema },
    penaltyWordsPerMistake: { type: Number, min: 0, max: 50 },
    freeErrorPercentage: { type: Number, min: 0, max: 100 },
    speedBasis: { type: String, enum: SPEED_BASES },
    errorBase: { type: String, enum: ERROR_BASES },

    // Named rule set (see MISTAKE_PRESETS). Fields set next to it override it.
    preset: { type: String, enum: MISTAKE_PRESET_NAMES },

    // Mistake records kept in a result. Counts stay exact beyond this limit.
    maxRecords: { type: Number, min: 0, max: 5000 },

    // Values a future exam engine needs, before they get their own field.
    customRules: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false },
);

const schema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 100,
    },

    authority: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    scope: {
      type: String,
      enum: ["CENTRAL", "STATE"],
      required: true,
      index: true,
    },

    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      index: true,
    },

    post: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    examType: {
      type: String,
      enum: ["WORD", "CHARACTER", "HYBRID"],
      required: true,
    },

    textMetadata: {
      type: textMetadataSchema,
      required: true,
    },

    keystrokeRules: {
      type: keystrokeRulesSchema,
      default: () => ({}),
    },

    // Optional. Leave unset to use the defaults described above.
    countingRules: {
      type: countingRulesSchema,
      default: undefined,
    },

    mistakeRules: {
      type: mistakeRulesSchema,
      default: undefined,
    },

    durationSeconds: {
      type: Number,
      required: true,
      min: 1,
      max: 7200,
    },

    status: {
      type: String,
      enum: ["DRAFT", "ACTIVE", "INACTIVE"],
      default: "DRAFT",
      index: true,
    },
  },
  { timestamps: true },
);

const TypingExam = mongoose.model("TypingExam", schema);

export default TypingExam;
