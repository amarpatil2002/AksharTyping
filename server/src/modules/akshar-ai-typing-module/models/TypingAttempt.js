// import mongoose from "mongoose";
// const schema = new mongoose.Schema(
//   {
//     userId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true,
//       index: true,
//     },
//     examId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "TypingExam",
//       required: true,
//       index: true,
//     },
//     passageId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "TypingPassage",
//       required: true,
//     },
//     originalText: { type: String, required: true },
//     typedText: { type: String, default: "" },
//     startedAt: { type: Date, required: true },
//     submittedAt: { type: Date },
//     status: {
//       type: String,
//       enum: ["STARTED", "SUBMITTED", "EXPIRED"],
//       default: "STARTED",
//       index: true,
//     },
//     submissionId: { type: String, sparse: true },
//     submittedTextHash: { type: String },
//   },
//   { timestamps: true },
// );
// schema.index({ userId: 1, examId: 1, status: 1 });
// const TypingAttempt = mongoose.model("TypingAttempt", schema);
// export default TypingAttempt;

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

    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      index: true,
    },

    passageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingPassage",
      required: true,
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

    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

// User attempt lookup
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

const TypingAttempt = mongoose.model("TypingAttempt", schema);

export default TypingAttempt;
