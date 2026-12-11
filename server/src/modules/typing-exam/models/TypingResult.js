import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * =========================================================
 * WORD SUMMARY
 * =========================================================
 */
const wordSummarySchema = new Schema(
  {
    expectedWords: { type: Number, required: true, min: 0 },
    typedWords: { type: Number, required: true, min: 0 },
    correctWords: { type: Number, required: true, min: 0 },
    incorrectWords: { type: Number, required: true, min: 0 },
    missingWords: { type: Number, required: true, min: 0 },
    extraWords: { type: Number, required: true, min: 0 },

    accuracy: { type: Number, required: true, min: 0, max: 100 },
    grossWpm: { type: Number, required: true, min: 0 },
    correctWpm: { type: Number, required: true, min: 0 },

    elapsedSeconds: { type: Number, required: true, min: 0 },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * CHARACTER SUMMARY
 * =========================================================
 */
const characterSummarySchema = new Schema(
  {
    expectedCharacters: { type: Number, required: true, min: 0 },
    typedCharacters: { type: Number, required: true, min: 0 },
    correctCharacters: { type: Number, required: true, min: 0 },
    incorrectCharacters: { type: Number, required: true, min: 0 },
    missingCharacters: { type: Number, required: true, min: 0 },
    extraCharacters: { type: Number, required: true, min: 0 },

    accuracy: { type: Number, required: true, min: 0, max: 100 },
    grossCpm: { type: Number, required: true, min: 0 },
    correctCpm: { type: Number, required: true, min: 0 },

    elapsedSeconds: { type: Number, required: true, min: 0 },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * CORE RESULT
 * =========================================================
 *
 * Stores both summaries whenever calculated.
 * examType determines which metric is used for official
 * exam-specific calculation.
 */
const coreResultSchema = new Schema(
  {
    word: {
      type: wordSummarySchema,
      default: null,
    },

    character: {
      type: characterSummarySchema,
      default: null,
    },

    // Key depressions (KDPH) and the counting rules that were applied.
    keystrokes: {
      type: Schema.Types.Mixed,
      default: null,
    },

    // Full / half mistake counts and records.
    mistakes: {
      type: Schema.Types.Mixed,
      default: null,
    },

    counting: {
      type: Schema.Types.Mixed,
      default: null,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * OFFICIAL RESULT
 * =========================================================
 */
const officialResultSchema = new Schema(
  {
    metrics: {
      type: Schema.Types.Mixed,
      default: {},
    },

    marks: {
      type: Schema.Types.Mixed,
      default: {},
    },

    qualification: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    _id: false,
    strict: false,
  },
);

/**
 * =========================================================
 * CALCULATION AUDIT
 * =========================================================
 */
const calculationSchema = new Schema(
  {
    calculatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * DETAIL REFERENCES
 * =========================================================
 */
const resultDetailsSchema = new Schema(
  {
    wordResultId: {
      type: Schema.Types.ObjectId,
      ref: "WordResult",
      default: null,
    },

    characterResultId: {
      type: Schema.Types.ObjectId,
      ref: "CharacterResult",
      default: null,
    },

    analyticsId: {
      type: Schema.Types.ObjectId,
      ref: "TypingAnalytics",
      default: null,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * TYPING RESULT
 * =========================================================
 */
const typingResultSchema = new Schema(
  {
    attemptId: {
      type: Schema.Types.ObjectId,
      ref: "TypingAttempt",
      required: true,
      unique: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    examId: {
      type: Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      index: true,
    },

    passageId: {
      type: Schema.Types.ObjectId,
      ref: "TypingPassage",
      required: true,
      index: true,
    },

    examType: {
      type: String,
      enum: ["WORD", "CHARACTER", "HYBRID"],
      required: true,
      index: true,
    },

    categoryGroup: {
      type: String,
      enum: ["OPEN", "RESERVED"],
      default: null,
    },

    language: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    elapsedSeconds: {
      type: Number,
      required: true,
      min: 0,
    },

    /**
     * Universal, compact core result.
     */
    coreResult: {
      type: coreResultSchema,
      required: true,
    },

    /**
     * Detailed result references.
     */
    details: {
      type: resultDetailsSchema,
      default: () => ({}),
    },

    /**
     * Exam-specific calculation.
     */
    officialResult: {
      type: officialResultSchema,
      default: null,
    },

    officialCalculationAvailable: {
      type: Boolean,
      required: true,
      default: false,
    },

    officialCalculationReason: {
      type: String,
      default: null,
      maxlength: 1000,
      trim: true,
    },

    /**
     * Convenient fields for filtering and reporting.
     */
    finalScore: {
      type: Number,
      default: null,
      min: 0,
    },

    marksObtained: {
      type: Number,
      default: null,
      min: 0,
    },

    maxMarks: {
      type: Number,
      default: null,
      min: 0,
    },

    qualified: {
      type: Boolean,
      default: null,
    },

    qualificationReason: {
      type: String,
      default: null,
      maxlength: 1000,
      trim: true,
    },

    /**
     * Historical exam configuration snapshot.
     */
    formulaSnapshot: {
      type: Schema.Types.Mixed,
      default: {},
    },

    calculation: {
      type: calculationSchema,
      required: true,
    },

    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },

    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: true,
  },
);

/**
 * =========================================================
 * INDEXES
 * =========================================================
 */

typingResultSchema.index({
  userId: 1,
  createdAt: -1,
});

typingResultSchema.index({
  userId: 1,
  examId: 1,
  createdAt: -1,
});

typingResultSchema.index({
  userId: 1,
  language: 1,
  examType: 1,
  createdAt: -1,
});

typingResultSchema.index({
  examId: 1,
  createdAt: -1,
});

typingResultSchema.index({
  userId: 1,
  qualified: 1,
  createdAt: -1,
});

typingResultSchema.index({
  examId: 1,
  marksObtained: -1,
  createdAt: -1,
});

const TypingResult =
  models.TypingResult || model("TypingResult", typingResultSchema);

export default TypingResult;
