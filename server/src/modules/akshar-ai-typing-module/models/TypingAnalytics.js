import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * =========================================================
 * TIMELINE ITEM
 * =========================================================
 *
 * One item represents one time interval.
 *
 * Speed values are calculated for that interval,
 * not mixed with cumulative timeline values.
 */
const timelineItemSchema = new Schema(
  {
    interval: {
      type: Number,
      required: true,
      min: 1,
    },

    minute: {
      type: Number,
      min: 1,
      default: null,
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
      required: true,
      min: 0,
    },

    /**
     * -------------------------------------------------------
     * WORD PERFORMANCE
     * -------------------------------------------------------
     */
    word: {
      typedWords: {
        type: Number,
        min: 0,
        default: null,
      },

      correctWords: {
        type: Number,
        min: 0,
        default: null,
      },

      incorrectWords: {
        type: Number,
        min: 0,
        default: null,
      },

      missingWords: {
        type: Number,
        min: 0,
        default: null,
      },

      extraWords: {
        type: Number,
        min: 0,
        default: null,
      },

      grossWpm: {
        type: Number,
        min: 0,
        default: null,
      },

      correctWpm: {
        type: Number,
        min: 0,
        default: null,
      },

      accuracy: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      cumulativeTypedWords: {
        type: Number,
        min: 0,
        default: null,
      },

      cumulativeCorrectWords: {
        type: Number,
        min: 0,
        default: null,
      },
    },

    /**
     * -------------------------------------------------------
     * CHARACTER PERFORMANCE
     * -------------------------------------------------------
     */
    character: {
      typedCharacters: {
        type: Number,
        min: 0,
        default: null,
      },

      correctCharacters: {
        type: Number,
        min: 0,
        default: null,
      },

      incorrectCharacters: {
        type: Number,
        min: 0,
        default: null,
      },

      missingCharacters: {
        type: Number,
        min: 0,
        default: null,
      },

      extraCharacters: {
        type: Number,
        min: 0,
        default: null,
      },

      grossCpm: {
        type: Number,
        min: 0,
        default: null,
      },

      correctCpm: {
        type: Number,
        min: 0,
        default: null,
      },

      accuracy: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      cumulativeTypedCharacters: {
        type: Number,
        min: 0,
        default: null,
      },

      cumulativeCorrectCharacters: {
        type: Number,
        min: 0,
        default: null,
      },
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * SPEED SUMMARY
 * =========================================================
 */
const speedSummarySchema = new Schema(
  {
    highest: {
      type: Number,
      min: 0,
      default: null,
    },

    lowest: {
      type: Number,
      min: 0,
      default: null,
    },

    average: {
      type: Number,
      min: 0,
      default: null,
    },

    firstInterval: {
      type: Number,
      min: 0,
      default: null,
    },

    lastInterval: {
      type: Number,
      min: 0,
      default: null,
    },

    consistencyPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    speedVariation: {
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
 * ACCURACY SUMMARY
 * =========================================================
 */
const accuracySummarySchema = new Schema(
  {
    average: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    highest: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    lowest: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    firstInterval: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    lastInterval: {
      type: Number,
      min: 0,
      max: 100,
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
 * VOLUME SUMMARY
 * =========================================================
 */
const volumeSummarySchema = new Schema(
  {
    total: {
      type: Number,
      min: 0,
      default: 0,
    },

    correct: {
      type: Number,
      min: 0,
      default: 0,
    },

    incorrect: {
      type: Number,
      min: 0,
      default: 0,
    },

    missing: {
      type: Number,
      min: 0,
      default: 0,
    },

    extra: {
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
 * WORD AND CHARACTER ANALYTICS SUMMARY
 * =========================================================
 */
const metricAnalyticsSchema = new Schema(
  {
    speed: {
      type: speedSummarySchema,
      default: () => ({}),
    },

    accuracy: {
      type: accuracySummarySchema,
      default: () => ({}),
    },

    volume: {
      type: volumeSummarySchema,
      default: () => ({}),
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * ACTIVITY ANALYTICS
 * =========================================================
 *
 * These values should only be populated when supported
 * by trustworthy input-event data.
 */
const activityAnalyticsSchema = new Schema(
  {
    totalInputEvents: {
      type: Number,
      min: 0,
      default: null,
    },

    insertionCount: {
      type: Number,
      min: 0,
      default: null,
    },

    deletionCount: {
      type: Number,
      min: 0,
      default: null,
    },

    replacementCount: {
      type: Number,
      min: 0,
      default: null,
    },

    backspaceCount: {
      type: Number,
      min: 0,
      default: null,
    },

    deleteKeyCount: {
      type: Number,
      min: 0,
      default: null,
    },

    pauseCount: {
      type: Number,
      min: 0,
      default: null,
    },

    totalPauseSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    longestPauseSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    averagePauseSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    activeTypingSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    idleSeconds: {
      type: Number,
      min: 0,
      default: null,
    },

    correctionRate: {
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
 * INSIGHT METRICS
 * =========================================================
 *
 * Machine-calculated facts, not frontend UI messages.
 */
const insightMetricsSchema = new Schema(
  {
    speedImproved: {
      type: Boolean,
      default: null,
    },

    accuracyImproved: {
      type: Boolean,
      default: null,
    },

    speedDropDetected: {
      type: Boolean,
      default: null,
    },

    accuracyDropDetected: {
      type: Boolean,
      default: null,
    },

    strongestInterval: {
      type: Number,
      min: 1,
      default: null,
    },

    weakestInterval: {
      type: Number,
      min: 1,
      default: null,
    },

    mostConsistentMetric: {
      type: String,
      enum: ["WORD", "CHARACTER", "NONE"],
      default: "NONE",
    },
  },
  {
    _id: false,
    strict: true,
  },
);

/**
 * =========================================================
 * TYPING ANALYTICS
 * =========================================================
 */
const typingAnalyticsSchema = new Schema(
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

    examType: {
      type: String,
      enum: ["WORD", "CHARACTER", "HYBRID"],
      required: true,
    },

    language: {
      type: String,
      required: false,
      trim: true,
      lowercase: true,
      index: true,
    },

    /**
     * Both metrics are stored when available.
     */
    metricAvailability: {
      word: {
        type: Boolean,
        default: false,
      },

      character: {
        type: Boolean,
        default: false,
      },
    },

    intervalSeconds: {
      type: Number,
      required: true,
      min: 1,
      default: 60,
    },

    totalDurationSeconds: {
      type: Number,
      required: true,
      min: 0,
    },

    speedTimeline: {
      type: [timelineItemSchema],
      default: [],
    },

    wordAnalytics: {
      type: metricAnalyticsSchema,
      default: null,
    },

    characterAnalytics: {
      type: metricAnalyticsSchema,
      default: null,
    },

    activityAnalytics: {
      type: activityAnalyticsSchema,
      default: () => ({}),
    },

    insights: {
      type: insightMetricsSchema,
      default: () => ({}),
    },

    calculation: {
      calculatedAt: {
        type: Date,
        default: Date.now,
      },
    },

    available: {
      type: Boolean,
      default: false,
      index: true,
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
  },
);

/**
 * =========================================================
 * INDEXES
 * =========================================================
 */

typingAnalyticsSchema.index({
  userId: 1,
  createdAt: -1,
});

typingAnalyticsSchema.index({
  userId: 1,
  language: 1,
  createdAt: -1,
});

typingAnalyticsSchema.index({
  userId: 1,
  examType: 1,
  createdAt: -1,
});

const TypingAnalytics =
  models.TypingAnalytics || model("TypingAnalytics", typingAnalyticsSchema);

export default TypingAnalytics;
