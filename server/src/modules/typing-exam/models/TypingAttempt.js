import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      required: false,
      index: true,
    },

    guestAccessTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      index: true,
    },

    categoryGroup: {
      type: String,
      enum: ["OPEN", "RESERVED"],
      default: null,
    },

    passageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingPassage",
      required: true,
    },

    // Layout the candidate chose for this attempt.
    keyboardLayout: {
      type: String,
      default: null,
    },

    // Any extra value an exam calculation needs from the candidate.
    calculationInputs: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    originalText: {
      type: String,
      required: true,
    },

    typedText: {
      type: String,
      default: "",
    },

    startedAt: {
      type: Date,
      required: true,
    },

    submittedAt: {
      type: Date,
    },

    status: {
      type: String,
      enum: ["STARTED", "SUBMITTED", "EXPIRED"],
      default: "STARTED",
      index: true,
    },

    submissionId: {
      type: String,
      sparse: true,
    },

    submittedTextHash: {
      type: String,
    },

    // Demo attempt identification
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Existing index
schema.index({
  userId: 1,
  examId: 1,
  status: 1,
});

// Demo attempt lookup
schema.index({
  isDemo: 1,
  examId: 1,
  status: 1,
});

// Supports the scheduled expired-demo cleanup query.
schema.index({
  isDemo: 1,
  expiresAt: 1,
});

const TypingAttempt =
  mongoose.models.TypingAttempt || mongoose.model("TypingAttempt", schema);

export default TypingAttempt;
