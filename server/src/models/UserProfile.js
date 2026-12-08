import mongoose from "mongoose";

const userProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    // Personal information
    dateOfBirth: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: ["male", "female", "other", "prefer_not_to_say"],
      default: null,
    },

    mobileNumber: {
      type: String,
      trim: true,
      default: null,
      maxlength: 20,
    },

    mobileVerified: {
      type: Boolean,
      default: false,
    },

    state: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    district: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    // Candidate information
    educationQualification: {
      type: String,
      enum: ["10TH", "12TH", "DIPLOMA", "GRADUATE", "POST_GRADUATE", "OTHER"],
      default: null,
    },

    preferredExamIds: {
      type: [String],
      default: [],
    },

    preferredPost: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    preparationStatus: {
      type: String,
      enum: ["BEGINNER", "PREPARING", "ADVANCED", "EXAM_READY"],
      default: "BEGINNER",
    },
  },
  {
    timestamps: true,
  },
);

const UserProfile = mongoose.model("UserProfile", userProfileSchema);

export default UserProfile;
