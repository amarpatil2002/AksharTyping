import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * =========================================================
 * WORD ERROR
 * =========================================================
 *
 * Word positions are 1-based.
 * Offsets use UTF-16 code units when supplied by the engine.
 */
const wordErrorSchema = new Schema(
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

    word: {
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
 * =========================================================
 * WORD METRICS
 * =========================================================
 */
const wordMetricsSchema = new Schema(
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

    completionPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },

    remainingPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * WORD SPEED AND ACCURACY
 * =========================================================
 */
const wordPerformanceSchema = new Schema(
  {
    accuracy: {
      type: Number,
      min: 0,
      max: 100,
    },

    grossWpm: {
      type: Number,
      min: 0,
    },

    correctWpm: {
      type: Number,
      min: 0,
    },

    elapsedSeconds: {
      type: Number,
      min: 0,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * WORD ERROR METRICS
 * =========================================================
 */
const wordErrorMetricsSchema = new Schema(
  {
    totalErrors: {
      type: Number,
      min: 0,
      default: 0,
    },

    errorRate: {
      type: Number,
      min: 0,
    },

    incorrectCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    missingCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    extraCount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * FREQUENT WORD MISTAKES
 * =========================================================
 */
const frequentWordSchema = new Schema(
  {
    word: {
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
 * =========================================================
 * WORD POSITION ANALYTICS
 * =========================================================
 */
const wordSectionSchema = new Schema(
  {
    section: {
      type: Number,
      required: true,
      min: 1,
    },

    startIndex: {
      type: Number,
      required: true,
      min: 1,
    },

    endIndex: {
      type: Number,
      required: true,
      min: 1,
    },

    expectedWords: {
      type: Number,
      min: 0,
      default: 0,
    },

    typedWords: {
      type: Number,
      min: 0,
      default: 0,
    },

    correctWords: {
      type: Number,
      min: 0,
      default: 0,
    },

    incorrectWords: {
      type: Number,
      min: 0,
      default: 0,
    },

    missingWords: {
      type: Number,
      min: 0,
      default: 0,
    },

    extraWords: {
      type: Number,
      min: 0,
      default: 0,
    },

    accuracy: {
      type: Number,
      min: 0,
      max: 100,
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * WORD RESULT
 * =========================================================
 */
const wordResultSchema = new Schema(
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
     * Word comparison configuration.
     */
    comparison: {
      caseSensitive: {
        type: Boolean,
        default: false,
      },

      punctuationSensitive: {
        type: Boolean,
        default: true,
      },

      whitespaceSensitive: {
        type: Boolean,
        default: false,
      },

      normalization: {
        type: String,
        enum: ["NFC", "NFD", "NFKC", "NFKD", "NONE"],
        default: "NFC",
      },
    },

    metrics: {
      type: wordMetricsSchema,
      required: true,
    },

    performance: {
      type: wordPerformanceSchema,
      required: true,
    },

    errorMetrics: {
      type: wordErrorMetricsSchema,
      required: true,
    },

    errors: {
      incorrect: {
        type: [wordErrorSchema],
        default: [],
      },

      missing: {
        type: [wordErrorSchema],
        default: [],
      },

      extra: {
        type: [wordErrorSchema],
        default: [],
      },
    },

    /**
     * Frequently repeated word mistakes.
     */
    frequentErrors: {
      incorrect: {
        type: [frequentWordSchema],
        default: [],
      },

      missing: {
        type: [frequentWordSchema],
        default: [],
      },

      extra: {
        type: [frequentWordSchema],
        default: [],
      },
    },

    positionAnalytics: {
      sectionCount: {
        type: Number,
        min: 0,
        default: 0,
      },

      sections: {
        type: [wordSectionSchema],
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

wordResultSchema.index({
  userId: 1,
  language: 1,
  createdAt: -1,
});

wordResultSchema.index({
  userId: 1,
  createdAt: -1,
});

const WordResult = models.WordResult || model("WordResult", wordResultSchema);

export default WordResult;
