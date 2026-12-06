import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * =========================================================
 * WORD CORE RESULT
 * =========================================================
 *
 * Generic typing performance.
 *
 * No exam-specific marks/pass/fail logic belongs here.
 */
const wordCoreResultSchema = new Schema(
  {
    expectedWords: {
      type: Number,
      required: true,
      min: 0,
    },

    typedWords: {
      type: Number,
      required: true,
      min: 0,
    },

    correctWords: {
      type: Number,
      required: true,
      min: 0,
    },

    incorrectWords: {
      type: Number,
      required: true,
      min: 0,
    },

    missingWords: {
      type: Number,
      required: true,
      min: 0,
    },

    extraWords: {
      type: Number,
      required: true,
      min: 0,
    },

    /**
     * =======================================================
     * WORD ERROR DETAILS
     * =======================================================
     *
     * Only incorrect, missing and extra items are stored.
     *
     * Correct words are NOT stored individually.
     *
     * Indexes are 1-based user-facing positions.
     */
    errors: {
      incorrect: {
        type: [
          new Schema(
            {
              index: {
                type: Number,
                required: true,
                min: 1,
              },

              expected: {
                type: String,
                required: true,
              },

              typed: {
                type: String,
                required: true,
              },
            },
            {
              _id: false,
              strict: true,
            },
          ),
        ],
        default: [],
      },

      missing: {
        type: [
          new Schema(
            {
              index: {
                type: Number,
                required: true,
                min: 1,
              },

              word: {
                type: String,
                required: true,
              },
            },
            {
              _id: false,
              strict: true,
            },
          ),
        ],
        default: [],
      },

      extra: {
        type: [
          new Schema(
            {
              index: {
                type: Number,
                required: true,
                min: 1,
              },

              word: {
                type: String,
                required: true,
              },
            },
            {
              _id: false,
              strict: true,
            },
          ),
        ],
        default: [],
      },
    },

    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    grossWpm: {
      type: Number,
      required: true,
      min: 0,
    },

    correctWpm: {
      type: Number,
      required: true,
      min: 0,
    },

    elapsedSeconds: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
    strict: true,
    suppressReservedKeysWarning: true,
  },
);

/**
 * =========================================================
 * CHARACTER CORE RESULT
 * =========================================================
 *
 * Generic character-level typing performance.
 */
const characterCoreResultSchema = new Schema(
  {
    expectedCharacters: {
      type: Number,
      required: true,
      min: 0,
    },

    typedCharacters: {
      type: Number,
      required: true,
      min: 0,
    },

    correctCharacters: {
      type: Number,
      required: true,
      min: 0,
    },

    incorrectCharacters: {
      type: Number,
      required: true,
      min: 0,
    },

    missingCharacters: {
      type: Number,
      required: true,
      min: 0,
    },

    extraCharacters: {
      type: Number,
      required: true,
      min: 0,
    },

    /**
     * =======================================================
     * CHARACTER ERROR DETAILS
     * =======================================================
     *
     * Only incorrect, missing and extra characters are stored.
     *
     * Correct characters are NOT stored individually.
     *
     * Indexes are 1-based user-facing positions.
     */
    errors: {
      incorrect: {
        type: [
          new Schema(
            {
              index: {
                type: Number,
                required: true,
                min: 1,
              },

              expected: {
                type: String,
                required: true,
              },

              typed: {
                type: String,
                required: true,
              },
            },
            {
              _id: false,
              strict: true,
            },
          ),
        ],
        default: [],
      },

      missing: {
        type: [
          new Schema(
            {
              index: {
                type: Number,
                required: true,
                min: 1,
              },

              character: {
                type: String,
                required: true,
              },
            },
            {
              _id: false,
              strict: true,
            },
          ),
        ],
        default: [],
      },

      extra: {
        type: [
          new Schema(
            {
              index: {
                type: Number,
                required: true,
                min: 1,
              },

              character: {
                type: String,
                required: true,
              },
            },
            {
              _id: false,
              strict: true,
            },
          ),
        ],
        default: [],
      },
    },

    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    grossCpm: {
      type: Number,
      required: true,
      min: 0,
    },

    correctCpm: {
      type: Number,
      required: true,
      min: 0,
    },

    elapsedSeconds: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
    strict: true,
    suppressReservedKeysWarning: true,
  },
);

/**
 * =========================================================
 * HYBRID CORE RESULT
 * =========================================================
 *
 * Hybrid contains both generic WORD and CHARACTER
 * calculations.
 *
 * No weighted score is stored here because weighting is
 * exam-specific.
 */
const hybridCoreResultSchema = new Schema(
  {
    word: {
      type: wordCoreResultSchema,
      required: true,
    },

    character: {
      type: characterCoreResultSchema,
      required: true,
    },

    elapsedSeconds: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
    strict: true,
    suppressReservedKeysWarning: true,
  },
);

/**
 * =========================================================
 * CORE RESULT
 * =========================================================
 *
 * Exactly one of:
 *
 *   WORD      -> word
 *   CHARACTER -> character
 *   HYBRID    -> hybrid
 *
 * Core result is universal and exam-independent.
 */
const coreResultSchema = new Schema(
  {
    word: {
      type: wordCoreResultSchema,
      default: null,
    },

    character: {
      type: characterCoreResultSchema,
      default: null,
    },

    hybrid: {
      type: hybridCoreResultSchema,
      default: null,
    },
  },
  {
    _id: false,
    strict: true,
    suppressReservedKeysWarning: true,
  },
);

/**
 * =========================================================
 * OFFICIAL / EXAM-SPECIFIC RESULT
 * =========================================================
 *
 * This is deliberately flexible because different exam
 * engines can return different metrics and qualification
 * structures.
 *
 * Examples:
 *
 *   BHC
 *   MPSC
 *   RSSB
 *   future exam engines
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
 *
 * Keeps the engine version used when the result was
 * calculated.
 *
 * No policy version or formula version is stored.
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
 * TYPING RESULT
 * =========================================================
 *
 * This document is the permanent historical record of
 * one completed typing attempt.
 *
 * It contains:
 *
 *   1. Universal core performance
 *   2. Exam-specific result
 *   3. Calculation/audit information
 *
 * React should derive graphs, progress bars, trends,
 * percentages, etc. from this data.
 *
 * Do NOT store UI state here.
 *
 *
 */

/**
 * =========================================================
 * ANALYTICS
 * =========================================================
 *
 * Backend-calculated timeline data for result analytics.
 * No frontend chart configuration is stored.
 */

const speedTimelineItemSchema = new Schema(
  {
    minute: { type: Number, min: 1 },
    interval: {
      type: Number,
      required: true,
      min: 1,
    },

    startSeconds: {
      type: Number,
      required: true,
      min: 0,
    },

    endSeconds: {
      type: Number,
      required: true,
      min: 0,
    },

    intervalSeconds: {
      type: Number,
      min: 0,
    },

    // Legacy word-only analytics fields remain optional for old records.
    wordsTyped: { type: Number, min: 0 },
    cumulativeWords: { type: Number, min: 0 },
    grossWpm: { type: Number, min: 0 },

    typedWords: { type: Number, min: 0 },
    correctWords: { type: Number, min: 0 },
    incorrectWords: { type: Number, min: 0 },
    correctWpm: { type: Number, min: 0 },
    wordAccuracy: { type: Number, min: 0, max: 100 },

    typedCharacters: { type: Number, min: 0 },
    correctCharacters: { type: Number, min: 0 },
    incorrectCharacters: { type: Number, min: 0 },
    grossCpm: { type: Number, min: 0 },
    correctCpm: { type: Number, min: 0 },
    characterAccuracy: { type: Number, min: 0, max: 100 },
    accuracy: { type: Number, min: 0, max: 100 },
  },
  {
    _id: false,
    strict: true,
  },
);

const analyticsSchema = new Schema(
  {
    metricType: {
      type: String,
      enum: ["WPM", "CPM", "WPM_AND_CPM"],
      default: "WPM",
    },

    speedTimeline: {
      type: [speedTimelineItemSchema],
      default: [],
    },

    intervalSeconds: {
      type: Number,
      default: 60,
      min: 1,
    },

    highestWpm: { type: Number, default: null, min: 0 },
    averageWpm: { type: Number, default: null, min: 0 },
    highestCpm: { type: Number, default: null, min: 0 },
    averageCpm: { type: Number, default: null, min: 0 },
    averageAccuracy: { type: Number, default: null, min: 0, max: 100 },
    averageWordAccuracy: { type: Number, default: null, min: 0, max: 100 },
    averageCharacterAccuracy: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    available: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

const typingResultSchema = new Schema(
  {
    /**
     * -------------------------------------------------------
     * ATTEMPT
     * -------------------------------------------------------
     */
    attemptId: {
      type: Schema.Types.ObjectId,
      ref: "TypingAttempt",
      required: true,
      unique: true,
    },

    /**
     * -------------------------------------------------------
     * USER
     * -------------------------------------------------------
     */
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      required: false,
      index: true,
    },

    /**
     * -------------------------------------------------------
     * EXAM
     * -------------------------------------------------------
     */
    examId: {
      type: Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      index: true,
    },

    /**
     * -------------------------------------------------------
     * PASSAGE
     * -------------------------------------------------------
     */
    passageId: {
      type: Schema.Types.ObjectId,
      ref: "TypingPassage",
      required: true,
      index: true,
    },

    analytics: {
      type: analyticsSchema,
      default: () => ({
        speedTimeline: [],
        intervalSeconds: 60,
        available: false,
      }),
    },

    /**
     * -------------------------------------------------------
     * EXAM ENGINE
     * -------------------------------------------------------
     *
     * This is now the single exam-specific calculation
     * identifier.
     *
     * Examples:
     *
     *   BHC_CLERK_ENGLISH
     *   BHC_CLERK_MARATHI
     *   MPSC_GROUP_C_CLERK_TYPIST_ENGLISH
     *   RSSB_LDC_JUNIOR_ASSISTANT_HINDI
     */

    /**
     * -------------------------------------------------------
     * ENGINE / EXAM TYPE
     * -------------------------------------------------------
     */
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

    /**
     * -------------------------------------------------------
     * LANGUAGE
     * -------------------------------------------------------
     */
    language: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    /**
     * -------------------------------------------------------
     * ELAPSED TIME
     * -------------------------------------------------------
     */
    elapsedSeconds: {
      type: Number,
      required: true,
      min: 0,
    },

    /**
     * =======================================================
     * CORE RESULT
     * =======================================================
     *
     * Universal typing performance.
     *
     * This should always be available after a successful
     * result calculation.
     */
    coreResult: {
      type: coreResultSchema,
      required: true,
    },

    /**
     * =======================================================
     * OFFICIAL / EXAM-SPECIFIC RESULT
     * =======================================================
     *
     * Can be null when an exam's official calculation
     * is unavailable.
     */
    officialResult: {
      type: officialResultSchema,
      default: null,
    },

    /**
     * Whether the official/exam-specific calculation
     * is actually available.
     */
    officialCalculationAvailable: {
      type: Boolean,
      required: true,
      default: false,
    },

    /**
     * Human-readable audit reason when official
     * calculation is unavailable.
     */
    officialCalculationReason: {
      type: String,
      default: null,
      maxlength: 1000,
      trim: true,
    },

    /**
     * =======================================================
     * CONVENIENCE RESULT FIELDS
     * =======================================================
     *
     * These are backend-derived values useful for
     * filtering/reporting.
     *
     * They are NOT UI state.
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
     * =======================================================
     * EXAM ENGINE SNAPSHOT
     * =======================================================
     *
     * Stores the exact exam-engine configuration used
     * for this historical result.
     *
     * This makes old results reproducible even if the
     * current engine configuration changes later.
     */
    formulaSnapshot: {
      type: Schema.Types.Mixed,
      default: {},
    },

    /**
     * =======================================================
     * CALCULATION AUDIT
     * =======================================================
     */
    calculation: {
      type: calculationSchema,
      required: true,
    },

    categoryGroup: {
      type: String,
      enum: ["OPEN", "RESERVED"],
      default: null,
    },

    /**
     * -------------------------------------------------------
     * DEMO IDENTIFICATION
     * -------------------------------------------------------
     */
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    /**
     * =======================================================
     * OPTIONAL METADATA
     * =======================================================
     *
     * Backend metadata only.
     *
     * Do not store:
     *   - chartData
     *   - progressBar
     *   - colors
     *   - graphType
     *   - React state
     */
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
 *
 * Optimized for:
 *   - user history
 *   - user + exam history
 *   - user + engine history
 *   - progress dashboards
 *   - qualification history
 *   - exam reporting
 */

/**
 * User's complete result history.
 */
typingResultSchema.index({
  userId: 1,
  createdAt: -1,
});

/**
 * User's results for a specific exam.
 */
typingResultSchema.index({
  userId: 1,
  examId: 1,
  createdAt: -1,
});

/**
 * User's language + exam type performance.
 */
typingResultSchema.index({
  userId: 1,
  language: 1,
  examType: 1,
  createdAt: -1,
});

/**
 * Exam-level reporting.
 */
typingResultSchema.index({
  examId: 1,

  createdAt: -1,
});

/**
 * Qualification filtering.
 */
typingResultSchema.index({
  userId: 1,
  qualified: 1,
  createdAt: -1,
});

/**
 * Official score ranking/reporting.
 */
typingResultSchema.index({
  examId: 1,
  marksObtained: -1,
  createdAt: -1,
});

/**
 * Prevent model recompilation during hot reloads.
 */
const TypingResult =
  models.TypingResult || model("TypingResult", typingResultSchema);

export default TypingResult;
