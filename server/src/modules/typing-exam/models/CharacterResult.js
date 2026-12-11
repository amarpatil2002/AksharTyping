import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Character error item.
 *
 * Position indexes are 1-based grapheme positions.
 * Offsets are UTF-16 offsets when supplied by JavaScript.
 */
const characterErrorSchema = new Schema(
  {
    index: {
      type: Number,
      required: true,
      min: 1,
    },

    expected: {
      type: String,
      default: null,
    },

    typed: {
      type: String,
      default: null,
    },

    character: {
      type: String,
      default: null,
    },

    expectedOffset: {
      type: Number,
      min: 0,
      default: null,
    },

    typedOffset: {
      type: Number,
      min: 0,
      default: null,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * Character counts and comparison statistics.
 */
const characterMetricsSchema = new Schema(
  {
    expectedCharacters: { type: Number, required: true, min: 0 },
    typedCharacters: { type: Number, required: true, min: 0 },
    correctCharacters: { type: Number, required: true, min: 0 },
    incorrectCharacters: { type: Number, required: true, min: 0 },
    missingCharacters: { type: Number, required: true, min: 0 },
    extraCharacters: { type: Number, required: true, min: 0 },

    completionPercentage: { type: Number, min: 0, max: 100 },
    remainingPercentage: { type: Number, min: 0, max: 100 },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * Character speed and accuracy.
 */
const characterPerformanceSchema = new Schema(
  {
    accuracy: { type: Number, min: 0, max: 100 },

    grossCpm: { type: Number, min: 0 },
    correctCpm: { type: Number, min: 0 },

    elapsedSeconds: { type: Number, min: 0 },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * Error classification.
 */
const characterErrorMetricsSchema = new Schema(
  {
    totalErrors: { type: Number, min: 0, default: 0 },
    errorRate: { type: Number, min: 0 },

    substitutionCount: { type: Number, min: 0, default: 0 },
    insertionCount: { type: Number, min: 0, default: 0 },
    deletionCount: { type: Number, min: 0, default: 0 },

    errorDistribution: {
      substitution: { type: Number, min: 0, default: 0 },
      insertion: { type: Number, min: 0, default: 0 },
      deletion: { type: Number, min: 0, default: 0 },
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * Frequent character mistakes.
 */
const frequentCharacterSchema = new Schema(
  {
    character: {
      type: String,
      required: true,
    },

    count: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * Section-wise character performance.
 */
const characterSectionSchema = new Schema(
  {
    section: { type: Number, required: true, min: 1 },

    startIndex: { type: Number, required: true, min: 1 },
    endIndex: { type: Number, required: true, min: 1 },

    expectedCharacters: { type: Number, min: 0, default: 0 },
    typedCharacters: { type: Number, min: 0, default: 0 },
    correctCharacters: { type: Number, min: 0, default: 0 },
    incorrectCharacters: { type: Number, min: 0, default: 0 },
    missingCharacters: { type: Number, min: 0, default: 0 },
    extraCharacters: { type: Number, min: 0, default: 0 },

    accuracy: { type: Number, min: 0, max: 100 },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * Character-level detailed result.
 */
const characterResultSchema = new Schema(
  {
    attemptId: {
      type: Schema.Types.ObjectId,
      ref: "TypingAttempt",
      required: true,
      unique: true,
      index: true,
    },

    typingResultId: {
      type: Schema.Types.ObjectId,
      ref: "TypingResult",
      required: true,
      index: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    language: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    /**
     * Unicode and character counting configuration.
     */
    unicode: {
      normalization: {
        type: String,
        enum: ["NFC", "NFD", "NFKC", "NFKD", "NONE"],
        default: "NFC",
      },

      segmentation: {
        type: String,
        enum: ["GRAPHEME", "CODE_POINT"],
        default: "GRAPHEME",
      },

      offsetUnit: {
        type: String,
        enum: ["UTF16_CODE_UNIT"],
        default: "UTF16_CODE_UNIT",
      },

      countWhitespace: {
        type: Boolean,
        default: true,
      },

      caseSensitive: {
        type: Boolean,
        default: false,
      },

      punctuationSensitive: {
        type: Boolean,
        default: true,
      },
    },

    metrics: {
      type: characterMetricsSchema,
      required: true,
    },

    performance: {
      type: characterPerformanceSchema,
      required: true,
    },

    errorMetrics: {
      type: characterErrorMetricsSchema,
      required: true,
    },

    errors: {
      incorrect: {
        type: [characterErrorSchema],
        default: [],
      },

      missing: {
        type: [characterErrorSchema],
        default: [],
      },

      extra: {
        type: [characterErrorSchema],
        default: [],
      },
    },

    frequentErrors: {
      incorrect: {
        type: [frequentCharacterSchema],
        default: [],
      },

      missing: {
        type: [frequentCharacterSchema],
        default: [],
      },

      extra: {
        type: [frequentCharacterSchema],
        default: [],
      },
    },

    positionAnalytics: {
      sectionCount: { type: Number, min: 0, default: 0 },

      sections: {
        type: [characterSectionSchema],
        default: [],
      },
    },

    calculation: {
      calculatedAt: {
        type: Date,
        default: Date.now,
      },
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
  },
  {
    timestamps: true,
    versionKey: false,
    strict: true,
    suppressReservedKeysWarning: true,
  },
);

characterResultSchema.index({
  userId: 1,
  language: 1,
  createdAt: -1,
});

characterResultSchema.index({
  userId: 1,
  createdAt: -1,
});

const CharacterResult =
  models.CharacterResult || model("CharacterResult", characterResultSchema);

export default CharacterResult;
