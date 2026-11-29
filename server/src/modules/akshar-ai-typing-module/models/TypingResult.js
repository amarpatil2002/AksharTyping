import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingAttempt",
      required: true,
      unique: true,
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
    engineId: { type: String, required: true },
    examType: { type: String, required: true },
    language: { type: String, required: true },
    elapsedSeconds: { type: Number, required: true, min: 0 },
    coreResult: { type: mongoose.Schema.Types.Mixed, required: true },
    officialResult: { type: mongoose.Schema.Types.Mixed, required: true },
    officialCalculationAvailable: { type: Boolean, required: true },
    officialCalculationReason: { type: String },
    marksObtained: { type: Number, default: null },
    maximumMarks: { type: Number, default: null },
    percentage: { type: Number, min: 0, max: 100, default: null },
    passed: { type: Boolean, default: null },
  },
  { timestamps: true },
);
const TypingResult = mongoose.model("TypingResult", schema);
export default TypingResult;
