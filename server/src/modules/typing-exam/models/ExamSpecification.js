import mongoose from "mongoose";

const { Schema } = mongoose;

// ======================================================
// Field helpers (keep every field consistent and bounded)
// All durations are stored in SECONDS.
// ======================================================

const SHORT_TEXT = 500;
const LONG_TEXT = 5000;

const str = (max = SHORT_TEXT, extra = {}) => ({
  type: String,
  trim: true,
  default: null,
  maxlength: max,
  ...extra,
});

const requiredStr = (max = SHORT_TEXT, extra = {}) =>
  str(max, { required: true, default: undefined, ...extra });

const num = (extra = {}) => ({ type: Number, min: 0, default: null, ...extra });

const percent = () => num({ max: 100 });

// `null` must be listed in enum when the default is null.
const nullableEnum = (values, extra = {}) => ({
  type: String,
  enum: [...values, null],
  default: null,
  ...extra,
});

const maxItems = (max) => ({
  validator: (value) => !value || value.length <= max,
  message: `Cannot contain more than ${max} items.`,
});

const stringList = (maxLength = LONG_TEXT, items = 100) => ({
  type: [{ type: String, trim: true, maxlength: maxLength }],
  default: [],
  validate: maxItems(items),
});

// Only http(s). Blocks "javascript:" and "data:" links rendered as <a href>.
const httpUrl = () =>
  str(2048, {
    validate: {
      validator: (value) => value == null || /^https?:\/\/\S+$/i.test(value),
      message: "URL must start with http:// or https://",
    },
  });

const isNumber = (value) => typeof value === "number" && !Number.isNaN(value);

// ======================================================
// Schema
// ======================================================

const examSpecificationSchema = new Schema(
  {
    // unique already creates the index, so no extra `index: true`.
    examId: {
      type: Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      unique: true,
    },

    // Basic information displayed before the exam.
    quickFacts: {
      officialName: str(),
      description: str(LONG_TEXT),
      examLevel: str(100),
      // e.g. "Qualifying", "Marks based (minimum qualifying marks)"
      nature: str(100),
      totalDurationSeconds: num(),
      // Extra time for scribe / Divyang candidates, ADDED to the total
      // (e.g. 300 = 5 extra minutes, so 10 min becomes 15 min).
      compensatoryTimeSeconds: num(),
      maximumMarks: num(),
      minimumPassingMarks: num(),
      language: str(50, { lowercase: true }),
      testType: nullableEnum(["WORD", "CHARACTER", "HYBRID"]),
    },

    // Rules the evaluation engine needs to count correctly.
    typingRules: {
      // e.g. 5 keystrokes = 1 word. Engine must not guess this.
      charactersPerWord: num({ min: 1 }),
      // Approximate words in the passage shown to the candidate.
      passageWordCount: num({ min: 1 }),
      // e.g. "Inscript", "Remington Gail", "Kruti Dev", "QWERTY"
      keyboardLayout: str(100),
      fontFamily: str(100),
    },

    // Test structure and sections.
    testStructure: {
      description: str(LONG_TEXT),
      sections: {
        type: [
          {
            name: requiredStr(),
            type: {
              type: String,
              enum: ["WORD", "CHARACTER", "HYBRID", "OTHER"],
              required: true,
            },
            sequence: { type: Number, min: 1, default: 1 },
            durationSeconds: num(),
            maximumMarks: num(),
            description: str(LONG_TEXT),
          },
        ],
        default: [],
        validate: maxItems(20),
      },
    },

    // Required typing speed (one entry per post / language).
    speedRequirements: {
      type: [
        {
          post: str(),
          language: requiredStr(50, { lowercase: true }),
          testType: nullableEnum(["WORD", "CHARACTER", "HYBRID"]),
          // QUALIFYING_SPEED: the pass speed.
          // FULL_MARKS_BENCHMARK: speed that earns full marks (marks-based
          // exams); NOT a pass mark. UI should label these differently.
          purpose: {
            type: String,
            enum: ["QUALIFYING_SPEED", "FULL_MARKS_BENCHMARK"],
            default: "QUALIFYING_SPEED",
          },
          speed: {
            value: num({ required: true, default: undefined }),
            // CPM and CHARACTERS_PER_MINUTE mean the same thing.
            // Keep both for existing data, then migrate to one.
            unit: {
              type: String,
              enum: ["WPM", "KDPH", "CPM", "CHARACTERS_PER_MINUTE"],
              required: true,
            },
          },
          durationSeconds: num(),
          passage: {
            // Typed on purpose (was Mixed). If you store ranges,
            // replace with { min, max }.
            value: num(),
            unit: str(50),
          },
          description: str(LONG_TEXT),
        },
      ],
      default: [],
      validate: maxItems(50),
    },

    // Marks calculation configuration.
    // `formula*` and `calculationSteps` are DISPLAY text only.
    // Never evaluate them; compute marks from the numeric fields in code.
    scoring: {
      enabled: { type: Boolean, default: false },
      maximumMarks: num(),
      minimumPassingMarks: num(),
      marksPerCorrectWord: num(),
      marksPerCorrectCharacter: num(),
      formula: str(LONG_TEXT),
      formulaDescription: str(LONG_TEXT),
      calculationSteps: stringList(),
      example: {
        correctWords: num(),
        correctCharacters: num(),
        marksPerCorrectWord: num(),
        marksPerCorrectCharacter: num(),
        deductedMarks: num(),
        calculatedMarks: num(),
        explanation: str(LONG_TEXT),
      },
      roundingMethod: {
        type: String,
        enum: ["NONE", "ROUND", "FLOOR", "CEIL"],
        default: "NONE",
      },
      decimalPlaces: { type: Number, min: 0, max: 4, default: 2 },
      notes: stringList(),
    },

    // How typing errors are counted.
    errorCounting: {
      method: str(),
      fullMistakes: stringList(),
      halfMistakes: stringList(),
      formula: str(LONG_TEXT),
      formulaDescription: str(LONG_TEXT),
      decimalPlaces: { type: Number, min: 0, max: 4, default: 2 },
      notes: stringList(),
    },

    // Pass/fail and qualifying conditions.
    qualification: {
      mode: nullableEnum(["QUALIFYING_ONLY", "MARKS_BASED", "BOTH"]),
      minimumSpeed: {
        value: num(),
        unit: str(30),
      },
      // Marks-based exams: correct words needed to reach minimumMarks.
      // Display helper only; the engine computes from scoring fields.
      minimumCorrectWords: num(),
      minimumAccuracyPercentage: percent(),
      maximumErrorPercentage: percent(),
      minimumMarks: num(),
      categoryLimits: {
        type: [
          {
            // OPEN = General, RESERVED = SC / ST / OBC / SBC.
            category: requiredStr(100, { enum: ["OPEN", "RESERVED"] }),
            minimumMarks: num(),
            maximumErrorPercentage: percent(),
            description: str(LONG_TEXT),
          },
        ],
        default: [],
        validate: maxItems(50),
      },
      formula: str(LONG_TEXT),
      description: str(LONG_TEXT),
      notes: stringList(),
    },

    // Typing test screen and interface requirements.
    interfaceRules: {
      type: [
        {
          feature: requiredStr(),
          status: {
            type: String,
            enum: ["REQUIRED", "ALLOWED", "NOT_ALLOWED", "OPTIONAL"],
            default: "OPTIONAL",
          },
          description: str(LONG_TEXT),
        },
      ],
      default: [],
      validate: maxItems(50),
    },

    // Additional skill tests, if applicable.
    skillTests: {
      type: [
        {
          name: requiredStr(),
          type: str(100),
          durationSeconds: num(),
          maximumMarks: num(),
          // Still free-form: validate its shape in the service layer (Zod).
          // After editing it in code call doc.markModified("skillTests").
          requirements: { type: Schema.Types.Mixed, default: {} },
          description: str(LONG_TEXT),
        },
      ],
      default: [],
      validate: maxItems(20),
    },

    // Official references and notifications.
    officialSources: {
      type: [
        {
          title: requiredStr(),
          url: httpUrl(),
          type: str(100),
          publishedAt: { type: Date, default: null },
          description: str(LONG_TEXT),
        },
      ],
      default: [],
      validate: maxItems(50),
    },

    // Instructions displayed before the test.
    instructions: stringList(),

    // ---------------- Publishing & audit ----------------
    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED"],
      default: "DRAFT",
    },
    // Bump on every published change; store it on each attempt so old
    // results can still be explained by the rules they were scored with.
    specVersion: { type: Number, min: 1, default: 1 },
    publishedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    timestamps: true,
    // Keep __v and make save() fail on concurrent admin edits
    // instead of silently overwriting each other.
    optimisticConcurrency: true,
  },
);

// Public listing: fetch published specs quickly.
examSpecificationSchema.index({ status: 1 });

// ======================================================
// Cross-field validation
// (runs on save()/create(); update queries must use
//  runValidators:true and do NOT run this hook, so edit
//  through doc.save())
// ======================================================

examSpecificationSchema.pre("validate", function () {
  const { quickFacts, scoring, testStructure, qualification } = this;

  const maxMarks = isNumber(scoring?.maximumMarks)
    ? scoring.maximumMarks
    : quickFacts?.maximumMarks;

  // One value, two places: they must agree.
  if (
    isNumber(quickFacts?.maximumMarks) &&
    isNumber(scoring?.maximumMarks) &&
    quickFacts.maximumMarks !== scoring.maximumMarks
  ) {
    this.invalidate(
      "scoring.maximumMarks",
      "Must match quickFacts.maximumMarks.",
    );
  }

  if (
    isNumber(quickFacts?.minimumPassingMarks) &&
    isNumber(scoring?.minimumPassingMarks) &&
    quickFacts.minimumPassingMarks !== scoring.minimumPassingMarks
  ) {
    this.invalidate(
      "scoring.minimumPassingMarks",
      "Must match quickFacts.minimumPassingMarks.",
    );
  }

  // Passing marks can never exceed the maximum.
  if (isNumber(maxMarks)) {
    const passing = [
      ["quickFacts.minimumPassingMarks", quickFacts?.minimumPassingMarks],
      ["scoring.minimumPassingMarks", scoring?.minimumPassingMarks],
      ["qualification.minimumMarks", qualification?.minimumMarks],
    ];

    for (const [path, value] of passing) {
      if (isNumber(value) && value > maxMarks) {
        this.invalidate(path, "Cannot be greater than the maximum marks.");
      }
    }
  }

  if (scoring?.enabled && !isNumber(maxMarks)) {
    this.invalidate(
      "scoring.maximumMarks",
      "Required when scoring is enabled.",
    );
  }

  // Sections: unique order, and totals must fit the exam.
  const sections = testStructure?.sections ?? [];

  if (sections.length > 0) {
    const sequences = sections.map((section) => section.sequence);

    if (new Set(sequences).size !== sequences.length) {
      this.invalidate(
        "testStructure.sections",
        "Section sequence numbers must be unique.",
      );
    }

    const sum = (key) =>
      sections.reduce(
        (total, section) => total + (isNumber(section[key]) ? section[key] : 0),
        0,
      );

    if (
      isNumber(quickFacts?.totalDurationSeconds) &&
      sum("durationSeconds") > quickFacts.totalDurationSeconds
    ) {
      this.invalidate(
        "testStructure.sections",
        "Section durations exceed the total exam duration.",
      );
    }

    if (isNumber(maxMarks) && sum("maximumMarks") > maxMarks) {
      this.invalidate(
        "testStructure.sections",
        "Section marks exceed the maximum marks.",
      );
    }
  }

  // Marks-based qualification needs scoring and a pass mark.
  const mode = qualification?.mode;
  if (mode === "MARKS_BASED" || mode === "BOTH") {
    if (!scoring?.enabled) {
      this.invalidate(
        "scoring.enabled",
        "Must be true when qualification mode uses marks.",
      );
    }
    if (!isNumber(qualification?.minimumMarks)) {
      this.invalidate(
        "qualification.minimumMarks",
        "Required when qualification mode uses marks.",
      );
    }
  }

  // Publishing rules.
  if (this.status === "PUBLISHED") {
    if (!quickFacts?.officialName) {
      this.invalidate("quickFacts.officialName", "Required before publishing.");
    }

    if (!mode) {
      this.invalidate("qualification.mode", "Required before publishing.");
    }

    if ((this.speedRequirements ?? []).length === 0) {
      this.invalidate(
        "speedRequirements",
        "At least one speed requirement is needed before publishing.",
      );
    }

    if (!this.publishedAt) {
      this.publishedAt = new Date();
    }
  }
});

// Safe in dev hot-reload / tests where the file is evaluated twice.
const ExamSpecification =
  mongoose.models.ExamSpecification ||
  mongoose.model("ExamSpecification", examSpecificationSchema);

export default ExamSpecification;
