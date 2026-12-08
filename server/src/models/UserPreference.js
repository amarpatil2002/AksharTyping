import mongoose from "mongoose";

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    // Typing preferences
    typingLanguage: {
      type: String,
      enum: ["ENGLISH", "HINDI", "MARATHI"],
      default: "ENGLISH",
    },

    keyboardLayout: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "INSCRIPT",
    },

    preferredFont: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "Arial",
    },

    targetWpm: {
      type: Number,
      min: 1,
      max: 200,
      default: 40,
    },

    preferredDurationSeconds: {
      type: Number,
      min: 60,
      max: 3600,
      default: 600,
    },

    examType: {
      type: String,
      enum: ["WORD", "CHARACTER", "HYBRID"],
      default: "WORD",
    },

    practiceDifficulty: {
      type: String,
      enum: ["BEGINNER", "INTERMEDIATE", "ADVANCED"],
      default: "BEGINNER",
    },

    // Notification preferences
    notifications: {
      emailNotifications: {
        type: Boolean,
        default: true,
      },

      examNotifications: {
        type: Boolean,
        default: true,
      },

      practiceReminders: {
        type: Boolean,
        default: false,
      },

      reminderTime: {
        type: String,
        default: "19:00",
        match: /^([01]\d|2[0-3]):([0-5]\d)$/,
      },
    },

    // Application preferences
    theme: {
      type: String,
      enum: ["LIGHT", "DARK", "SYSTEM"],
      default: "LIGHT",
    },

    appLanguage: {
      type: String,
      enum: ["en", "hi", "mr"],
      default: "en",
    },

    timezone: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "Asia/Kolkata",
    },
  },
  {
    timestamps: true,
  },
);

const UserPreference = mongoose.model("UserPreference", userPreferenceSchema);

export default UserPreference;
