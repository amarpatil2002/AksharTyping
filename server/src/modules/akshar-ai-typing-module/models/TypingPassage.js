import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TypingExam",
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    language: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    text: {
      type: String,
      required: true,
      maxlength: 30000,
    },

    // SYSTEM = created by admin/system
    // USER = created by a user
    source: {
      type: String,
      enum: ["SYSTEM", "USER"],
      default: "SYSTEM",
      required: true,
      index: true,
    },

    // Required only for user-created passages
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    // Whether a non-authenticated user can start this passage
    guestAccess: {
      type: Boolean,
      default: false,
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

const TypingPassage = mongoose.model("TypingPassage", schema);

export default TypingPassage;
